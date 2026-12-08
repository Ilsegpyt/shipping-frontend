import { getAccessToken } from "../../../../services/api";
import { isLockActive } from "../../../../services/customsClearanceService";
import C from "./core.js";
import { HOUSE_EDIT_KEYS, HOUSE_FIELD_KEYS } from "./shipmentTypes.js";

// Soft lock + local draft recovery for the Open table (same behaviour as FCL Ocean Transport).
export const LOCK_TIMEOUT_MINUTES = 10;
export const HEARTBEAT_MS = 210000; // 3.5 minutes, well inside the 10-minute lock

const sameId = (a, b) => !!a && !!b && String(a).toLowerCase() === String(b).toLowerCase();

/** Current user id as the API stores it in LockedByUserId. */
export const userIdOf = (user) => user?.id || user?.userId || user?.sub || "";

/** True while another user holds an unexpired lock on the row. */
export const lockedByOther = (row, myId) =>
  !!row?.lockedByUserId && !sameId(row.lockedByUserId, myId) && isLockActive(row.lockedAtUtc, LOCK_TIMEOUT_MINUTES);

/* ---------- dirty check ---------- */
const norm = (v) => (v == null ? "" : String(v).trim());

// Latest update is read-only in row Edit mode, never sent by the row save and changed separately (Add update),
// so it does not count as an edit (FCL hasShipmentEdits skips its "updates" column the same way).
const NOT_ROW_EDITS = new Set(["latestUpdate"]);

const houseValues = (draft) => JSON.stringify((draft.houses || []).map((h) => [h.id, ...HOUSE_EDIT_KEYS.map((key) => norm(h[key]))]));

/** True when two edit drafts differ in any editable schema field, house or split container type. */
export function hasCustomsEdits(k, a, b) {
  if (!a || !b) return false;
  for (const f of C.schemas[k].fields) if (!NOT_ROW_EDITS.has(f.key) && norm(a[f.key]) !== norm(b[f.key])) return true;
  if (houseValues(a) !== houseValues(b)) return true;
  return JSON.stringify((a.containers || []).map(norm)) !== JSON.stringify((b.containers || []).map(norm));
}

/* ---------- local drafts (localStorage "customs_draft_<id>") ---------- */
const draftKey = (id) => `customs_draft_${id}`;

export function readDraft(id) {
  try {
    const saved = JSON.parse(localStorage.getItem(draftKey(id)) || "null");
    return saved && saved.draft ? saved : null;
  } catch {
    return null;
  }
}

export function storeDraft(id, reportType, draft) {
  try {
    localStorage.setItem(draftKey(id), JSON.stringify({ id, reportType, savedAt: new Date().toISOString(), draft }));
    return true;
  } catch {
    return false; // storage full or blocked: the conflict dialog still offers Copy
  }
}

export function removeDraft(id) {
  try {
    localStorage.removeItem(draftKey(id));
  } catch {
    // storage unavailable
  }
}

/* ---------- tab close / refresh ---------- */
/** Releases our lock while the page unloads (keepalive request survives the navigation). */
export function unlockOnUnload(id) {
  if (!id) return;
  const base = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/+$/, "");
  const token = getAccessToken() || localStorage.getItem("accessToken");
  try {
    fetch(`${base}/api/customs-clearance/shipments/${id}/unlock`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ force: false }),
      credentials: "include",
      keepalive: true,
    });
  } catch {
    // ignore: the lock expires by itself after 10 minutes
  }
}

/* ---------- copy the edits (conflict dialog) ---------- */
const cell = (v) => String(v ?? "").replace(/[\t\r\n]+/g, " ");
const html = (v) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Header + one row of the edited values (plus one per extra house): tab-separated text and an HTML table (pastes into Excel). */
export function draftClipboard(k, draft, fmt) {
  const fields = C.schemas[k].fields.filter((f) => f.key !== "latestUpdate");
  const values = fields.map((f) =>
    f.key === "containerType" && draft.containers?.length ? draft.containers.join(" | ") : fmt.display(draft[f.key], f).replace(/^—$/, ""),
  );
  const houseRows = (draft.houses || []).map((h) =>
    fields.map((f) => (HOUSE_FIELD_KEYS.includes(f.key) ? fmt.display(h[f.key], f).replace(/^—$/, "") : "")),
  );
  const rows = [values, ...houseRows];
  const headers = fields.map((f) => fmt.label(f));
  return {
    text: headers.map(cell).join("\t") + "\n" + rows.map((r) => r.map(cell).join("\t")).join("\n"),
    html: `<table><tr>${headers.map((h) => `<th>${html(h)}</th>`).join("")}</tr>${rows.map((r) => `<tr>${r.map((v) => `<td>${html(v)}</td>`).join("")}</tr>`).join("")}</table>`,
  };
}
