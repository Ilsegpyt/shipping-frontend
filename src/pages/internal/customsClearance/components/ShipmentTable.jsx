import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronRight, Lock, RotateCcw, Trash2, Unlock, X } from "lucide-react";
import { useAuth } from "../../../../auth/AuthContext";
import customsClearanceService, { CUSTOMS_PERMISSIONS, hasPermission } from "../../../../services/customsClearanceService";
import C from "../lib/core.js";
import { TRACK_CLASS, fieldColor, fieldWidth, rulesJsonOf } from "../lib/format.js";
import { HOUSE_FIELD_KEYS, hasHouses, houseDrafts, houseSummary, housesPayload, typeFields, withTypeFields } from "../lib/shipmentTypes.js";
import { HEARTBEAT_MS, hasCustomsEdits, lockedByOther, readDraft, removeDraft, storeDraft, unlockOnUnload, userIdOf } from "../lib/softLock.js";
import LockConflictDialog from "./dialogs/LockConflictDialog.jsx";
import { useApp } from "../appContext.js";
import FieldInput from "./FieldInput.jsx";
import HouseRows, { HouseCell, MergedClientCell } from "./HouseRows.jsx";
import ContainerCell from "./ContainerCell.jsx";
import ActiveDetailsDrawer from "./ActiveDetailsDrawer.jsx";
import { closeShipmentDialog, deactivateShipmentDialog } from "./dialogs/TableDialogs.jsx";
import { FOCUS_ROW_EVENT, alertBadge, alertTone, alertTooltip } from "../lib/alertText.js";
import { cairoStamp } from "../lib/drawerHelpers.js";

// Alert 2 (free time end) and Alert 3 (D/O date): errors on these fields stay on the row until fixed or cancelled.
const ARRIVAL_KEYS = ["freeTime", "dateOfFreeTimeEnd", "doDate"];

/** Edit draft: the row's field values under their API names, plus the split container types. */
function draftOf(k, r) {
  const draft = { id: r.id, reportType: r.reportType, containers: C.isSplit(r) ? C.containerParts(r) : [] };
  for (const f of C.schemas[k].fields) {
    const v = C.value(r, f.key);
    draft[f.key] = v == null ? "" : f.type === "datetime" ? String(v).slice(0, 16) : String(v);
  }
  if (k === "OceanImport") {
    draft.dateOfFreeTimeEnd = C.freeTimeEndDate(draft.ataDate, draft.freeTime);
    draft.shipmentType = r.shipmentType || "";
    draft.factory = r.factory || "";
    draft.houses = houseDrafts(r);
  }
  return draft;
}

/** PUT body: UpdateCustomsShipmentRequest. Only table-editable fields; locked create-form fields are never sent. */
function updatePayload(k, draft) {
  const field = (key) => C.schemas[k].fields.find((f) => f.key === key);
  const toApi = (key) => {
    if (key === "containers") return draft.containers.length ? draft.containers : null;
    // Ocean Import: inspection date is sent only for the Red / GreenImports tracks.
    if (key === "inspectionDate" && k === "OceanImport" && !C.allowsInspection(draft.track)) return null;
    const v = C.clean(draft[key]);
    if (!v) return null;
    return field(key)?.type === "number" ? Number(v) : v;
  };
  const details = Object.fromEntries(C.updateKeys[k].map((key) => [key, toApi(key)]));
  if (k === "OceanImport") details.houses = housesPayload(draft.houses);
  return {
    shipmentNumber: toApi("shipmentNumber"),
    certificateNumber: toApi("certificateNumber"),
    [C.DETAILS[k]]: details,
  };
}

/* ---------- table ---------- */
export default function ShipmentTable({ scope }) {
  const app = useApp();
  const { lang, fmt, tables, scopeKind, filters, selections, setSelection, setUpdatesCtx, updateShipment, toast, alertsSummary, reload, replaceRow, alertFilter } = app;
  const { t, label, display, typeLabel, statusName } = fmt;
  const ar = lang === "ar";
  const { user } = useAuth();
  const canEdit = hasPermission(user, CUSTOMS_PERMISSIONS.edit);
  const canClose = hasPermission(user, CUSTOMS_PERMISSIONS.close);
  const canDelete = hasPermission(user, CUSTOMS_PERMISSIONS.delete);
  const canTakeOver = hasPermission(user, CUSTOMS_PERMISSIONS.takeOver);
  const myId = userIdOf(user);
  const k = scopeKind(scope);
  const s = filters[scope];
  const table = tables[scope];
  // Rows keep the server order: Sort by / direction are applied in SQL over all pages.
  const rows = table.items;
  const closed = scope === "closed";
  // FCL pattern: rows are read-only; one row at a time opens with Edit and closes with Save / Cancel.
  const [editing, setEditing] = useState(null); // { id, draft, original }
  const [saving, setSaving] = useState(false);

  const fs = withTypeFields(k, C.reportFields(k).filter((f) => !s.columns || s.columns.includes(f.key)));
  const firstHouseField = fs.find((f) => HOUSE_FIELD_KEYS.includes(f.key)); // carries the house number
  const sel = selections[scope];
  const showActions = !closed;

  // Keep the selection limited to rows on the current page.
  useEffect(() => {
    const allowed = new Set(rows.map((r) => r.id));
    if ([...sel].some((id) => !allowed.has(id))) setSelection(scope, new Set([...sel].filter((id) => allowed.has(id))));
  });

  // Soft lock (FCL pattern): the row being edited is locked on the server; editingLockIdRef is the lock this tab holds.
  const editingLockIdRef = useRef(null);
  const [openingEditId, setOpeningEditId] = useState(null); // lock / fresh read in flight
  const [availableDrafts, setAvailableDrafts] = useState({}); // id -> a local draft can be restored
  const [conflict, setConflict] = useState(null); // { type, id, fresh, lockerName, errMsg, stored }
  const [retrying, setRetrying] = useState(false);
  const releaseLock = useCallback((id) => {
    if (!id) return;
    if (editingLockIdRef.current === id) editingLockIdRef.current = null;
    customsClearanceService.unlock(id).catch(() => {}); // an unreleased lock expires after 10 minutes
  }, []);

  // Switching report, table, page, search, rules, sort or alert chip drops an unsaved edit and releases its lock.
  const viewKey = [k, scope, s.page, s.size, s.q, rulesJsonOf(s.rules), s.sort, s.dir, scope === "open" ? alertFilter : ""].join("|");
  useEffect(() => {
    setEditing(null);
    setConflict(null);
    if (editingLockIdRef.current) releaseLock(editingLockIdRef.current);
  }, [viewKey, releaseLock]);

  // Tab close / refresh: a keepalive unlock; leaving the table (unmount) unlocks normally.
  useEffect(() => {
    const onUnload = () => unlockOnUnload(editingLockIdRef.current);
    window.addEventListener("pagehide", onUnload);
    window.addEventListener("beforeunload", onUnload);
    return () => {
      window.removeEventListener("pagehide", onUnload);
      window.removeEventListener("beforeunload", onUnload);
      const held = editingLockIdRef.current;
      if (held) releaseLock(held);
    };
  }, [releaseLock]);

  // Heartbeat: renew the lock every 3.5 minutes while the row is open for editing.
  const editingId = editing?.id;
  useEffect(() => {
    if (!editingId) return undefined;
    const timer = setInterval(() => customsClearanceService.lock(editingId).catch(() => {}), HEARTBEAT_MS);
    return () => clearInterval(timer);
  }, [editingId]);

  // FCL-style details drawer (Open shipments). It follows the live row, so a refresh after "Add update" shows at once.
  const [details, setDetails] = useState(null); // the row it was opened with
  const detailsRow = details ? table.items.find((x) => x.id === details.id) || details : null;
  const canOpenDetails = !closed && !editing && !saving;
  const openDetails = (e, r) => {
    if (!canOpenDetails) return;
    if (e.target.closest("button, a, input, select, textarea")) return;
    if (window.getSelection()?.toString().trim()) return; // the user is selecting text to copy
    setFocusId(null);
    setDetails(r);
  };
  const closeDetails = useCallback(() => setDetails(null), []);
  const detailsHint = t("Click to view details & add update", "انقر لعرض التفاصيل وإضافة تحديث");

  const toggleRow = (id, on) => {
    const n = new Set(sel);
    on ? n.add(id) : n.delete(id);
    setSelection(scope, n);
  };
  const togglePage = (on) => {
    const n = new Set(sel);
    rows.forEach((r) => (on ? n.add(r.id) : n.delete(r.id)));
    setSelection(scope, n);
  };

  // The alerts briefing asks for one shipment: highlight its row and scroll to it once it is on the page.
  const [focusId, setFocusId] = useState(null);
  // Consolidations whose houses are hidden (shown by default). A row in Edit mode always shows them.
  const [collapsed, setCollapsed] = useState(() => new Set());
  const toggleHouses = (id) =>
    setCollapsed((cur) => {
      const next = new Set(cur);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const showHouses = (id) => setCollapsed((cur) => new Set([...cur].filter((x) => x !== id)));
  // View only: Consolidations whose repeated client is shown once per house instead of merged. Nothing is saved.
  const [unmergedClients, setUnmergedClients] = useState(() => new Set());
  const toggleClientMerge = (id) =>
    setUnmergedClients((cur) => {
      const next = new Set(cur);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const tableRef = useRef(null);

  // Top horizontal scrollbar, kept in sync with the grid both ways. Its spacer follows the grid's real scroll width,
  // measured by a ResizeObserver (columns, rows, Edit mode). Same idea as the FCL data entry grid.
  const gridRef = useRef(null);
  const topScrollRef = useRef(null);
  const isSyncingScroll = useRef(false);
  const [scrollSize, setScrollSize] = useState({ scroll: 0, client: 0 });
  useEffect(() => {
    const grid = gridRef.current;
    if (!grid || typeof ResizeObserver === "undefined") return undefined;
    const measure = () =>
      setScrollSize((cur) =>
        cur.scroll === grid.scrollWidth && cur.client === grid.clientWidth ? cur : { scroll: grid.scrollWidth, client: grid.clientWidth },
      );
    const observer = new ResizeObserver(measure); // fires once on observe, then on every size change
    observer.observe(grid);
    if (tableRef.current) observer.observe(tableRef.current);
    return () => observer.disconnect();
  }, [fs.length, rows.length, scope, editing]);
  // Both strips share the page direction (ltr / rtl), so copying scrollLeft keeps them aligned either way.
  const syncScroll = (from, to) => {
    if (isSyncingScroll.current || !from || !to) return;
    isSyncingScroll.current = true;
    to.scrollLeft = from.scrollLeft;
    requestAnimationFrame(() => {
      isSyncingScroll.current = false;
    });
  };
  const hasHorizontalScroll = scrollSize.scroll > scrollSize.client + 1;
  useEffect(() => {
    if (closed) return;
    const onFocusRow = (e) => {
      const id = e.detail?.id || null;
      setFocusId(id);
      if (id) showHouses(id);
    };
    window.addEventListener(FOCUS_ROW_EVENT, onFocusRow);
    return () => window.removeEventListener(FOCUS_ROW_EVENT, onFocusRow);
  }, [closed]);
  useEffect(() => {
    if (!focusId) return;
    tableRef.current?.querySelector(`tr[data-row-id="${CSS.escape(focusId)}"]`)?.scrollIntoView({ block: "center" });
  }, [focusId, table.items]);

  const lockerOf = (err, r) => err?.response?.data?.lockedByName || r?.lockedByName || t("another user", "مستخدم آخر");

  // Edit always starts from the latest server row; a stored local draft is offered only if it really differs.
  const beginEdit = (fresh) => {
    replaceRow("open", fresh);
    const draft = draftOf(k, fresh);
    const stored = readDraft(fresh.id);
    if (stored && hasCustomsEdits(k, stored.draft, draft)) setAvailableDrafts((a) => ({ ...a, [fresh.id]: true }));
    else if (stored) removeDraft(fresh.id);
    showHouses(fresh.id); // its houses stay open after the save
    setEditing({ id: fresh.id, draft, original: fresh, errors: {} });
  };

  const inactiveMessage = () =>
    t(
      "This shipment was moved to Inactive by another user and can no longer be saved.",
      "الشحنة دي اتنقلت لأرشيف غير النشطة من مستخدم آخر ومش هينفع تتحفظ.",
    );
  const leaveDeactivated = (id, draft) => {
    if (draft) storeDraft(id, k, draft); // the typed values stay recoverable (and copyable) from this browser
    if (editingLockIdRef.current === id) editingLockIdRef.current = null;
    setEditing(null);
    setConflict(null);
    toast(inactiveMessage(), true);
    reload("open");
  };

  // acquire = lock (Edit / Check & Edit) or takeOver (managers).
  const openForEdit = async (r, acquire = customsClearanceService.lock) => {
    setFocusId(null);
    setOpeningEditId(r.id);
    try {
      const current = await customsClearanceService.getById(r.id).catch(() => null);
      if (current?.isDeleted) return leaveDeactivated(r.id, null);
      await acquire(r.id);
      editingLockIdRef.current = r.id;
      const fresh = await customsClearanceService.getById(r.id).catch(() => r);
      beginEdit(fresh);
    } catch (err) {
      if (err?.response?.status === 409) {
        replaceRow("open", { ...r, lockedByName: lockerOf(err, r) });
        toast(t(`Cannot edit: shipment is currently being edited by (${lockerOf(err, r)}).`, `مش هينفع التعديل: الشحنة بيعدّلها دلوقتي (${lockerOf(err, r)}).`), true);
      } else {
        toast(err?.response?.data?.error || err?.message || t("Could not open the shipment for editing.", "تعذر فتح الشحنة للتعديل."), true);
      }
      reload("open");
    } finally {
      setOpeningEditId(null);
    }
  };

  const startEdit = (r) => {
    if (lockedByOther(r, myId)) {
      toast(t(`Cannot edit: shipment is currently being edited by (${lockerOf(null, r)}).`, `مش هينفع التعديل: الشحنة بيعدّلها دلوقتي (${lockerOf(null, r)}).`), true);
      return;
    }
    openForEdit(r);
  };
  const checkAndEdit = (r) => openForEdit(r); // the lock may have been released or expired meanwhile
  const takeOverEdit = (r) => openForEdit(r, customsClearanceService.takeOver);

  const cancelEdit = () => {
    if (saving || !editing) return;
    const id = editing.id;
    setEditing(null);
    releaseLock(id);
    customsClearanceService.getById(id).then((fresh) => replaceRow("open", fresh)).catch(() => {});
  };

  // Local draft actions (Actions column while editing).
  const restoreDraft = (id) => {
    const stored = readDraft(id);
    if (stored)
      setEditing((e) => {
        if (!e || e.id !== id) return e;
        // Houses come from the stored draft only when they are still the same houses.
        const ids = (list) => (list || []).map((h) => h.id).join();
        const houses = ids(stored.draft.houses) === ids(e.draft.houses) ? stored.draft.houses : e.draft.houses;
        return { ...e, draft: { ...e.draft, ...stored.draft, shipmentType: e.draft.shipmentType, factory: e.draft.factory, houses } };
      });
    setAvailableDrafts((a) => ({ ...a, [id]: false }));
  };
  const discardDraft = (id) => {
    removeDraft(id);
    setAvailableDrafts((a) => ({ ...a, [id]: false }));
  };

  // Conflict: back the edits up locally and open the recovery dialog (the row stays in Edit mode underneath).
  const openConflict = (type, id, draft, extra = {}) => {
    const stored = storeDraft(id, k, draft);
    if (stored) setAvailableDrafts((a) => ({ ...a, [id]: true }));
    setConflict({ type, id, stored, ...extra });
  };
  const discardConflict = () => {
    const c = conflict;
    setConflict(null);
    setEditing(null);
    if (c.type !== "LOCKED_BY_OTHER") releaseLock(c.id);
    else if (editingLockIdRef.current === c.id) editingLockIdRef.current = null; // someone else holds it now
    if (c.fresh) replaceRow("open", c.fresh);
    else customsClearanceService.getById(c.id).then((fresh) => replaceRow("open", fresh)).catch(() => {});
  };
  // Sticky Alert 2 / 3 errors stay on their field until the field is valid again (checked on every change).
  const patchDraft = (patch) =>
    setEditing((e) => {
      if (!e) return e;
      const draft = { ...e.draft, ...patch };
      if (k === "OceanImport" && ("ataDate" in patch || "freeTime" in patch)) {
        draft.dateOfFreeTimeEnd = C.freeTimeEndDate(draft.ataDate, draft.freeTime);
      }
      const keys = Object.keys(e.errors || {});
      if (!keys.length) return { ...e, draft };
      const still = C.arrivalIssues(draft);
      const errors = {};
      for (const key of keys) {
        const issue = still.find((x) => x.key === key);
        if (issue) errors[key] = fmt.message(issue, k);
      }
      return { ...e, draft, errors };
    });
  const setFieldErrors = (errors) => setEditing((e) => (e ? { ...e, errors } : e));

  const saveEdit = async () => {
    if (!editing || saving) return;
    const { draft, original } = editing;

    const check = { ...draft };
    for (const f of C.schemas[k].fields) if (f.type === "number" && /^\d+$/.test(C.clean(check[f.key]))) check[f.key] = Number(check[f.key]);
    const errors = C.issues(k, check);
    if (errors.length) {
      // Alert 2 / 3 problems stay on the row; anything else is a toast as before.
      const sticky = {};
      for (const e of errors) if (ARRIVAL_KEYS.includes(e.key) && !sticky[e.key]) sticky[e.key] = fmt.message(e, k);
      setFieldErrors(sticky);
      const rest = errors.filter((e) => !ARRIVAL_KEYS.includes(e.key));
      if (rest.length) toast(rest.map((e) => fmt.message(e, k)).join("\n"), true);
      return;
    }

    if (k !== "Domestic" && C.isSplit(original) && Number(check.numberOfContainers) !== Number(C.value(original, "numberOfContainers")))
      return toast(t("Merge container types before changing the count.", "ادمج مقاسات الحاويات قبل تغيير العدد."), true);

    setSaving(true);
    const id = editing.id;

    // Pre-save check against the server (FCL): another user's lock, or a save made after this edit started.
    const fresh = await customsClearanceService.getById(id).catch(() => null);
    if (fresh?.isDeleted) {
      setSaving(false);
      return leaveDeactivated(id, draft);
    }
    if (fresh && lockedByOther(fresh, myId)) {
      setSaving(false);
      return openConflict("LOCKED_BY_OTHER", id, draft, { fresh, lockerName: fresh.lockedByName });
    }
    if (fresh && hasCustomsEdits(k, draftOf(k, fresh), draftOf(k, original))) {
      setSaving(false);
      return openConflict("MODIFIED_BY_OTHER", id, draft, { fresh });
    }
    // Safe: renew our lock (it may have expired) right before saving.
    try {
      await customsClearanceService.lock(id);
      editingLockIdRef.current = id;
    } catch (err) {
      setSaving(false);
      return err?.response?.status === 409
        ? openConflict("LOCKED_BY_OTHER", id, draft, { fresh, lockerName: lockerOf(err, fresh) })
        : openConflict("TIMEOUT", id, draft, { fresh, errMsg: err?.response?.data?.error || err?.message });
    }

    const result = await updateShipment(id, updatePayload(k, draft));
    setSaving(false);
    if (!result.ok && result.status === 409) {
      if (hasCustomsEdits(k, draft, draftOf(k, original))) openConflict("LOCKED_BY_OTHER", id, draft, { lockerName: result.data?.lockedByName });
      else openConflict("TIMEOUT", id, draft, { errMsg: result.error });
      return;
    }
    if (!result.ok) {
      // Server-side Alert 2 / 3 messages are matched back to their field.
      const sticky = {};
      const rest = [];
      for (const line of String(result.error || "").split("\n").filter(Boolean)) {
        const key = /^Enter the free time/i.test(line) ? "freeTime" : /free time end/i.test(line) ? "dateOfFreeTimeEnd" : /D\/O date/i.test(line) ? "doDate" : null;
        if (key) sticky[key] = sticky[key] ? sticky[key] + " " + line : line;
        else rest.push(line);
      }
      setFieldErrors(sticky);
      if (rest.length || !Object.keys(sticky).length) toast(rest.join("\n") || result.error, true);
      return;
    }
    // Saved: the server released the lock; the local backup is no longer needed.
    removeDraft(id);
    setAvailableDrafts((a) => ({ ...a, [id]: false }));
    if (editingLockIdRef.current === id) editingLockIdRef.current = null;
    setEditing(null);
    // Auto-closed Ocean Import saves already showed their own toast.
    if (!result.autoClosed) toast(t("Shipment saved.", "تم حفظ الشحنة."));
  };

  // TIMEOUT only: take the lock again and retry the same save.
  const retryLockAndSave = async () => {
    if (!conflict) return;
    setRetrying(true);
    try {
      await customsClearanceService.lock(conflict.id);
      editingLockIdRef.current = conflict.id;
      setConflict(null);
      await saveEdit();
    } catch (err) {
      setConflict((c) =>
        c && err?.response?.status === 409
          ? { ...c, type: "LOCKED_BY_OTHER", lockerName: lockerOf(err, c.fresh) }
          : c && { ...c, errMsg: err?.response?.data?.error || err?.message },
      );
    } finally {
      setRetrying(false);
    }
  };


  const emptyText = table.loading
    ? t("Loading shipments…", "جاري تحميل الشحنات…")
    : table.error
      ? table.error
      : s.q
        ? t("No matching shipments. Change the search.", "لا توجد شحنات مطابقة. غيّر البحث.")
        : closed
          ? t("No closed shipments in this section.", "لا توجد شحنات مغلقة في القسم ده.")
          : t("Add a shipment above to start.", "أضف شحنة من فوق للبدء.");

  return (
    <>
    <div
      ref={topScrollRef}
      className="egrid-topscroll"
      aria-hidden="true"
      style={{ visibility: hasHorizontalScroll ? "visible" : "hidden" }}
      onScroll={() => syncScroll(topScrollRef.current, gridRef.current)}
    >
      <div style={{ width: scrollSize.scroll + "px" }} />
    </div>
    <div
      ref={gridRef}
      onScroll={() => syncScroll(gridRef.current, topScrollRef.current)}
      className={"egrid" + (closed ? " archive-scroll" : "") + (table.loading ? " is-loading" : "")}
    >
      <table ref={tableRef} id={closed ? "closedTable" : "eTable"} className={closed ? "shipmentTable" : undefined}>
        <thead id={closed ? "closedHead" : "eHead"}>
          <tr>
            {fs.map((f) => (
              <th key={f.key} style={{ "--gc": "#0b4f7a", "--w": fieldWidth(f) + "px" }}>
                <span>
                  {label(f)}
                  <small className="dtype">{typeLabel(f)}</small>
                </span>
                {(C.locked(k, f.key) || typeFields[f.key]) && <i className="lk" aria-hidden="true">🔒</i>}
              </th>
            ))}
            <th className="workflow-head" style={{ "--w": "110px" }}>
              <span>{t("Status", "حالة الشحنة")}</span>
            </th>
            {showActions && (
              <th className="actions-head" style={{ "--w": "120px" }}>
                <span>{t("Actions", "الإجراءات")}</span>
              </th>
            )}
            {showActions && (
              <th className="op-entered-head" style={{ "--w": "180px" }}>
                <span>{t("Operation / entered", "العملية والمُدخل")}</span>
              </th>
            )}
            <th className="selection-head" style={{ "--w": "60px" }}>
              <span>
                <input
                  type="checkbox"
                  className="selectpage"
                  aria-label={t("Select this page", "تحديد الصفحة")}
                  checked={!!rows.length && rows.every((r) => sel.has(r.id))}
                  onChange={(e) => togglePage(e.target.checked)}
                />
              </span>
            </th>
          </tr>
        </thead>
        <tbody id={closed ? "closedBody" : "eBody"}>
          {rows.map((r) => {
            const rowEditing = !closed && editing?.id === r.id;
            const rowLocked = !closed && !rowEditing && lockedByOther(r, myId);
            const row = rowEditing ? editing.draft : r;
            const read = (key) => C.value(row, key);
            // Alerts 1 & 4 come from the API row (Open Ocean Import only).
            const alerts = closed ? { eta: null, freeTime: null, do: null } : C.alertsOf(r);
            const alertCell = { etaDate: alerts.eta && "eta-" + alerts.eta, dateOfFreeTimeEnd: alerts.freeTime && "ft-" + alerts.freeTime, doDate: alerts?.do && "do-" + alerts.do };
            const alertTitle = {
              etaDate: alertTooltip(t, "etaDate", alerts.eta, read("etaDate"), alertsSummary?.today),
              dateOfFreeTimeEnd: alertTooltip(t, "dateOfFreeTimeEnd", alerts.freeTime, read("dateOfFreeTimeEnd"), alertsSummary?.today),
              doDate: alertTooltip(t, "doDate", alerts.do, read("doDate"), alertsSummary?.today),
            };
            const rowAlert = alerts.eta === "overdue" || alerts.freeTime === "expired" || alerts.do ? " alert-bad" : alerts.eta || alerts.freeTime ? " alert-warn" : "";
            const multiHouse = k === "OceanImport" && hasHouses(r);
            const housesOpen = multiHouse && (rowEditing || !collapsed.has(r.id));
            // Houses shown: shipment fields are one merged cell over all the houses; this row also holds house 1.
            const span = housesOpen ? r.houses.length : undefined;
            const houseDraft = rowEditing ? editing.draft : null;
            const sameClient = housesOpen && r.houses.every((h) => C.id(h.clientId) === C.id(r.houses[0].clientId));
            const clientMerged = sameClient && !unmergedClients.has(r.id);
            // A merged client cannot carry the house numbers, so they go on Factory (always shown).
            const numberField = sameClient ? typeFields.factory : firstHouseField;
            const trackKey = k === "OceanImport" && !multiHouse ? C.clean(read("track")).toLowerCase() : "";
            const rowTrack = TRACK_CLASS[trackKey] ? " " + TRACK_CLASS[trackKey] : "";
            const alertLevel = { etaDate: alerts.eta, dateOfFreeTimeEnd: alerts.freeTime, doDate: alerts.do };
            const fieldErrors = rowEditing ? editing.errors || {} : {};
            const errorLines = Object.values(fieldErrors);
            const errorRow = errorLines.length > 0 && (
              <tr className="row-errors">
                <td colSpan={fs.length + (showActions ? 4 : 2)}>
                  <div className="ccl-row-errors" role="alert">
                    <b>{t("Cannot save this row:", "مش هينفع حفظ الصف ده:")}</b>
                    <ul>
                      {errorLines.map((m) => (
                        <li key={m}>{m}</li>
                      ))}
                    </ul>
                  </div>
                </td>
              </tr>
            );
            return (
              <Fragment key={r.id}>
              {/* Merged cells cannot be split by a row, so with houses shown the errors come above them. */}
              {housesOpen && errorRow}
              <tr
                data-row-id={r.id}
                className={(sel.has(r.id) ? "selected" : "") + (rowEditing ? " row-editing" : "") + rowTrack + rowAlert + (focusId === r.id ? " row-focus" : "") + (housesOpen ? " house-first" : "")}
              >
                {fs.map((f) => {
                  // Houses hidden: the per-house fields are only summed up.
                  const perHouse = multiHouse && HOUSE_FIELD_KEYS.includes(f.key);
                  if (clientMerged && f.key === "clientId")
                    return <MergedClientCell key={f.key} r={r} f={f} onUnmerge={() => toggleClientMerge(r.id)} />;
                  if (perHouse && housesOpen)
                    return (
                      <HouseCell
                        key={f.key} scope={scope} k={k} r={r} f={f} index={0} numbered={f === numberField} draft={houseDraft} onPatch={patchDraft}
                        onMerge={sameClient && f.key === "clientId" ? () => toggleClientMerge(r.id) : undefined}
                      />
                    );
                  const locked = C.locked(k, f.key) || closed || !!typeFields[f.key];
                  const disabled =
                    !perHouse && C.inactive(k, f.key, { certificationType: read("certificationType"), track: read("track"), shipmentType: read("shipmentType") });
                  const isTypes = f.key === "containerType";
                  const isLatest = f.key === "latestUpdate";
                  const autoCalculated = k === "OceanImport" && f.key === "dateOfFreeTimeEnd";
                  const fieldEditable = rowEditing && !perHouse && !locked && !disabled && !isLatest && !isTypes && !autoCalculated;

                  let inner;
                  if (perHouse) inner = <span className="truncate house-sum" dir="auto">{houseSummary(r.houses, f, fmt)}</span>;
                  else if (f.key === "shipmentType" && multiHouse)
                    inner = (
                      <button
                        type="button"
                        className="house-toggle"
                        aria-expanded={housesOpen}
                        disabled={rowEditing}
                        title={housesOpen ? t("Hide houses", "إخفاء الهاوسات") : t("Show houses", "عرض الهاوسات")}
                        onClick={() => toggleHouses(r.id)}
                      >
                        {housesOpen ? <ChevronDown size={14} aria-hidden="true" /> : <ChevronRight size={14} aria-hidden="true" className="house-chev" />}
                        <span>{display(r.shipmentType, f)}</span>
                        <b>{fmt.fmtN(r.houses.length)}</b>
                      </button>
                    );
                  else if (isTypes) inner = <ContainerCell row={row} editing={rowEditing} onChange={patchDraft} />;
                  else if (isLatest)
                    inner = (
                      <button className="updbtn" onClick={() => setUpdatesCtx({ scope, id: r.id })}>
                        <div>
                          <span className="updtextcell" dir="auto">{r.latestUpdate || t("No updates yet", "لا توجد تحديثات")}</span>
                        </div>
                      </button>
                    );
                  else if (fieldEditable)
                    inner = (
                      <div className="cell-editor">
                        <FieldInput
                          k={k}
                          f={f}
                          value={row[f.key]}
                          pod={row.pod}
                          onChange={(v) => {
                            if (f.key === "pod" && v !== row.pod) patchDraft({ pod: v, terminal: "" });
                            // A track without inspection (blank, Blue, Yellow, Green) clears the inspection date.
                            else if (f.key === "track" && !C.allowsInspection(v)) patchDraft({ track: v, inspectionDate: "" });
                            else patchDraft({ [f.key]: v });
                          }}
                        />
                      </div>
                    );
                  else
                    inner = (
                      <>
                        {f.key === "currentStage" ? (
                          // Long stage names wrap to two lines instead of being cut; full text on hover.
                          <span
                            dir="auto"
                            title={disabled ? undefined : display(read(f.key), f)}
                            style={{ whiteSpace: "normal", overflowWrap: "anywhere", lineHeight: 1.3, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}
                          >
                            {disabled ? "—" : display(read(f.key), f)}
                          </span>
                        ) : (
                          <span className="truncate" dir="auto">{disabled ? "—" : display(read(f.key), f)}</span>
                        )}
                        {alertLevel[f.key] && (
                          <span className={"ccl-alert-badge tone-" + alertTone(alertLevel[f.key])}>
                            {alertBadge(t, f.key, alertLevel[f.key], read(f.key), alertsSummary?.today)}
                          </span>
                        )}
                        {locked && <span className="lockicon" aria-hidden="true">⌑</span>}
                      </>
                    );

                  const stateClass = disabled ? "cell-disabled" : locked ? "cell-locked" : autoCalculated && rowEditing ? "cell-auto" : "";
                  const alertClass = alertCell[f.key] ? " cell-alert " + alertCell[f.key] : "";
                  const fieldError = fieldErrors[f.key];
                  // Read-only data cells of Open rows open the details drawer (Latest update keeps its own updates popup).
                  const clickable = canOpenDetails && (!isLatest || perHouse);
                  const baseTitle =
                    fieldError ||
                    alertTitle[f.key] ||
                    (perHouse
                      ? houseSummary(r.houses, f, fmt)
                      : locked
                      ? t("Locked after entry", "مقفول بعد الإدخال")
                      : autoCalculated
                        ? t("Calculated automatically from ATA Date + Free time", "يتحسب تلقائياً من تاريخ وصول المركب + مدة السماح")
                        : fieldEditable
                          ? undefined
                          : display(read(f.key), f));
                  return (
                    <td key={f.key} data-field={f.key} rowSpan={span} style={{ "--gc": fieldColor(f), "--w": fieldWidth(f) + "px" }}>
                      <div
                        className={
                          "cbox grp-g" + (f.group + 1) + " " + stateClass + (fieldEditable ? " editing" : "") + alertClass + (fieldError ? " field-error" : "") + (clickable ? " cbox-details" : "")
                        }
                        title={clickable ? [baseTitle, detailsHint].filter(Boolean).join("\n") : baseTitle}
                        onClick={clickable ? (e) => openDetails(e, r) : undefined}
                        aria-invalid={fieldError ? true : undefined}
                      >
                        {inner}
                      </div>
                    </td>
                  );
                })}
                <td className="workflow-cell" rowSpan={span} style={{ "--w": "110px" }}>
                  <div className="cbox status">
                    {/* Ocean Import closes automatically (stage reaches port release): status badge only. */}
                    {closed || !canClose || (r.reportType ?? k) === "OceanImport" ? (
                      <span className={closed ? "closed-badge" : undefined}>{statusName(r.status)}</span>
                    ) : (
                      <select
                        value="Open"
                        disabled={rowEditing || rowLocked}
                        title={rowLocked ? t(`Being edited by ${r.lockedByName || "another user"}`, `قيد التعديل بواسطة ${r.lockedByName || "مستخدم آخر"}`) : undefined}
                        aria-label={t("Shipment status", "حالة الشحنة")}
                        onChange={() => closeShipmentDialog(app, r)}
                      >
                        <option value="Open">{statusName("Open")}</option>
                        <option value="Closed">{statusName("Closed")}</option>
                      </select>
                    )}
                  </div>
                </td>
                {showActions && (
                  <td className="actions-cell" rowSpan={span} style={{ "--w": "120px" }}>
                    <div className="cbox actions">
                      {rowEditing ? (
                        <>
                          <button type="button" className="act-btn save" disabled={saving} onClick={saveEdit}>
                            {saving ? t("Saving…", "جاري الحفظ…") : t("Save", "حفظ")}
                          </button>
                          <button type="button" className="act-btn" disabled={saving} onClick={cancelEdit}>
                            {t("Cancel", "إلغاء")}
                          </button>
                          {availableDrafts[r.id] && (
                            <span className="draft-pill" role="group" aria-label={t("Local draft", "مسودة محلية")}>
                              <button type="button" onClick={() => restoreDraft(r.id)} title={t("Restore your unsaved edits", "استرجاع تعديلاتك اللي ما اتحفظتش")}>
                                <RotateCcw size={12} aria-hidden="true" /> {t("Restore Draft", "استرجاع المسودة")}
                              </button>
                              <button type="button" className="x" onClick={() => discardDraft(r.id)} title={t("Discard draft", "تجاهل المسودة")} aria-label={t("Discard draft", "تجاهل المسودة")}>
                                <X size={12} aria-hidden="true" />
                              </button>
                            </span>
                          )}
                        </>
                      ) : rowLocked && canEdit ? (
                        <>
                          <button
                            type="button"
                            className="act-btn locked"
                            disabled={!!editing || openingEditId === r.id}
                            onClick={() => checkAndEdit(r)}
                            title={t(`Being edited by ${r.lockedByName || "another user"} — click to check and edit`, `قيد التعديل بواسطة ${r.lockedByName || "مستخدم آخر"} — انقر للتحقق والبدء`)}
                          >
                            <Lock size={12} aria-hidden="true" />
                            <span className="lock-name">{r.lockedByName || t("Locked", "مقفول")}</span>
                            <small>{openingEditId === r.id ? t("Checking…", "جاري التحقق…") : t("Click to check and edit", "انقر للتحقق والبدء")}</small>
                          </button>
                          {canTakeOver && (
                            <button type="button" className="act-btn takeover" disabled={!!editing || openingEditId === r.id} onClick={() => takeOverEdit(r)}>
                              <Unlock size={12} aria-hidden="true" /> {t("Take Over", "فك القفل")}
                            </button>
                          )}
                        </>
                      ) : canEdit || canDelete ? (
                        <>
                          {canEdit && (
                            <button
                              type="button"
                              className="act-btn edit"
                              disabled={!!editing || !!openingEditId}
                              title={editing ? t("Save or cancel the row being edited first.", "احفظ أو الغي السطر المفتوح الأول.") : undefined}
                              onClick={() => startEdit(r)}
                            >
                              {openingEditId === r.id ? t("Opening…", "جاري الفتح…") : t("Edit", "تعديل")}
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              className="act-btn deactivate"
                              disabled={!!editing}
                              title={t("Move to Inactive", "نقل لغير النشطة")}
                              aria-label={t("Move to Inactive", "نقل لغير النشطة") + " " + (r.shipmentNumber || "")}
                              onClick={() => deactivateShipmentDialog(app, r)}
                            >
                              <Trash2 size={13} aria-hidden="true" />
                            </button>
                          )}
                        </>
                      ) : (
                        <span className="muted small">{t("View only", "عرض فقط")}</span>
                      )}
                    </div>
                  </td>
                )}
                {showActions && (
                  <td className="op-entered-cell" rowSpan={span} style={{ "--w": "180px" }}>
                    <div
                      className={"cbox op-entered-card" + (canOpenDetails ? " cbox-details" : "")}
                      title={canOpenDetails ? detailsHint : undefined}
                      onClick={canOpenDetails ? (e) => openDetails(e, r) : undefined}
                    >
                      <span className="op-entered-ref">{r.id ? `CCL-${String(r.id).slice(0, 8).toUpperCase()}` : "—"}</span>
                      <span className="op-entered-date">{cairoStamp(r.createdAtUtc, ar)}</span>
                      <span className="op-entered-user">{r.createdByName || "—"}</span>
                    </div>
                  </td>
                )}
                <td className="selection-cell" rowSpan={span} style={{ "--w": "60px" }}>
                  <div className="cbox checkcell">
                    <input
                      className="row-select"
                      type="checkbox"
                      checked={sel.has(r.id)}
                      aria-label={t("Select shipment ", "تحديد الشحنة ") + (r.shipmentNumber || r.id)}
                      onChange={(e) => toggleRow(r.id, e.target.checked)}
                    />
                  </div>
                </td>
              </tr>
              {!housesOpen && errorRow}
              {housesOpen && <HouseRows scope={scope} k={k} r={r} fs={clientMerged ? fs.filter((f) => f.key !== "clientId") : fs} numberField={numberField} draft={houseDraft} onPatch={patchDraft} />}
              </Fragment>
            );
          })}
        </tbody>
      </table>
      <div className="eempty" id={closed ? "closedEmpty" : "eEmpty"} role={table.error ? "alert" : undefined} style={{ display: rows.length ? "none" : "block" }}>
        {emptyText}
      </div>
    </div>
    {/* Outside the scrolling grid so table reloads (is-loading) never dim the drawer. */}
    {detailsRow && <ActiveDetailsDrawer key={detailsRow.id} row={detailsRow} onClose={closeDetails} />}
    {conflict && editing && (
      <LockConflictDialog
        conflict={conflict}
        k={k}
        draft={editing.draft}
        retrying={retrying}
        onDiscard={discardConflict}
        onRetry={retryLockAndSave}
        onClose={() => setConflict(null)}
      />
    )}
    </>
  );
}
