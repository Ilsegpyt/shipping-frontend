import { memo, useCallback, useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, ChevronDown, Lock, Pencil, Plus, RefreshCw, Save } from "lucide-react";
import { useAuth } from "../../../../auth/AuthContext";
import customsClearanceService, { CUSTOMS_PERMISSIONS, hasPermission } from "../../../../services/customsClearanceService";
import C from "../lib/core.js";
import { typeFields } from "../lib/shipmentTypes.js";
import { HOUSE_FIELDS, SHIPMENT_FIELDS, customsDays, draftOf, isDirty, supplementaryIssues, supplementaryPayload } from "../lib/supplementary.js";
import { apiError, useApp } from "../appContext.js";
import OptionSelect from "./OptionSelect.jsx";
import { ConfirmDialog, ValidationErrorsDialog } from "./dialogs/TableDialogs.jsx";

// Main data shown read-only, as entered in Data Entry.
const MAIN_SHIPMENT_KEYS = [
  "shipmentType", "shipmentNumber", "clearanceType", "mbl", "shippingLine", "numberOfContainers", "containerType",
  "pod", "terminal", "etaDate", "ataDate", "freeTime", "dateOfFreeTimeEnd", "doDate", "storageFreeTime",
];
const MAIN_HOUSE_KEYS = [
  "clientId", "factory", "acidNumber", "hbl", "certificateNumber", "track", "customsDeclarations", "commodity",
  "missingDocs", "inspectionDate", "currentStage", "latestUpdate",
];
// Shown per house in the top box, next to the current stage and the updates.
const ENTRY_HOUSE_KEYS = ["certificateNumber", "track", "customsDeclarations", "commodity", "missingDocs", "inspectionDate"];
const fieldOf = (key) =>
  typeFields[key] || C.schemas.OceanImport.fields.find((f) => f.key === key) || { key, en: key, ar: key, type: "text" };
const mainValue = (ship, key) => ship[key] ?? ship.oceanImportDetails?.[key];
/** Merged: the shared type. Unmerged: how many containers of each type, e.g. "2 × 40' Dry High, 1 × 20' Dry Standard". */
function containerSummary(ship, fmt) {
  const parts = C.containerParts(ship);
  if (!C.isSplit(ship)) return parts[0];
  return [...new Set(parts)].map((type) => `${parts.filter((x) => x === type).length} × ${fmt.optionLabel(type)}`).join(", ");
}
/** Houses with their main data. A shipment without a type is one house whose id is the shipment id (same rule as the API). */
const mainHouses = (ship) =>
  ship.houses?.length ? ship.houses : [{ id: ship.id, ...Object.fromEntries(MAIN_HOUSE_KEYS.map((key) => [key, mainValue(ship, key)])) }];

const CARD = "rounded-2xl border border-slate-200 bg-white shadow-xs";
const GRID = "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3";
const TH = "px-2 py-2 text-start text-[11px] font-bold text-slate-500";
const INPUT =
  "w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 outline-none focus:border-sky-500 focus:ring-4 focus:ring-sky-200/70 disabled:bg-slate-50 disabled:text-slate-700";
const BTN =
  "inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold shadow-2xs cursor-pointer transition disabled:opacity-40 disabled:cursor-not-allowed";
const BTN_PLAIN = BTN + " bg-white border-slate-200 text-slate-700 hover:bg-slate-50";
const BTN_MAIN = BTN + " bg-[#0f4c81] border-[#0f4c81] text-white hover:bg-[#0c3d68]";

export default function SupplementaryEditor({ shipmentId, onBack }) {
  const { fmt, lang, toast, openDialog, closeDialog } = useApp();
  const { t, stamp, statusName } = fmt;
  const { user } = useAuth();
  const [loaded, setLoaded] = useState(null); // { ship, saved, entryUpdates }
  const [draft, setDraft] = useState(null);
  const [editing, setEditing] = useState(false); // read-only until Edit, and again after a save
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [ship, saved] = await Promise.all([
      customsClearanceService.getById(shipmentId),
      customsClearanceService.getSupplementary(shipmentId),
    ]);
    // The updates written in Data Entry, per house (a shipment without a type has one, without a house id).
    const entryUpdates = new Map(
      await Promise.all(
        mainHouses(ship).map(async (h) => [h.id, await customsClearanceService.getUpdates(shipmentId, ship.houses?.length ? h.id : null)]),
      ),
    );
    return { ship, saved, entryUpdates };
  }, [shipmentId]);
  const show = useCallback((data) => {
    setLoaded(data);
    setDraft(draftOf(data.saved));
    setEditing(false);
    setError("");
  }, []);

  useEffect(() => {
    let alive = true;
    load()
      .then((data) => alive && show(data))
      .catch((err) => alive && setError(apiError(err, "Could not load the supplementary data.")));
    return () => {
      alive = false;
    };
  }, [load, show]);

  const dirty = Boolean(loaded && draft && isDirty(loaded.saved, draft));
  // Closing or refreshing the browser tab with unsaved changes asks first.
  useEffect(() => {
    if (!dirty) return undefined;
    const ask = (e) => e.preventDefault();
    window.addEventListener("beforeunload", ask);
    return () => window.removeEventListener("beforeunload", ask);
  }, [dirty]);

  const setField = useCallback((key, value) => setDraft((d) => ({ ...d, [key]: value })), []);
  const setHouseField = (index, key, value) =>
    setDraft((d) => ({ ...d, houses: d.houses.map((h, i) => (i === index ? { ...h, [key]: value } : h)) }));

  const discardThen = (action) => {
    if (!dirty) return action();
    openDialog(
      <ConfirmDialog
        title={t("Unsaved changes", "تعديلات لم تُحفظ")}
        text={t("Your changes on this shipment are not saved and will be lost.", "تعديلاتك على الشحنة دي لسه ما اتحفظتش وهتضيع.")}
        confirmText={t("Discard changes", "تجاهل التعديلات")}
        onConfirm={() => {
          closeDialog();
          action();
        }}
      />,
    );
  };
  const reload = async () => {
    setBusy(true);
    try {
      show(await load());
    } catch (err) {
      toast(apiError(err, "Could not load the supplementary data."), true);
    }
    setBusy(false);
  };

  const save = async () => {
    const issues = supplementaryIssues(draft, t);
    if (issues.length) {
      openDialog(<ValidationErrorsDialog errors={issues} />);
      return;
    }
    setBusy(true);
    try {
      await customsClearanceService.updateSupplementary(shipmentId, supplementaryPayload(loaded.saved.version, draft));
    } catch (err) {
      setBusy(false);
      openDialog(<ValidationErrorsDialog errors={apiError(err).split("\n")} />);
      return;
    }
    toast(t("Supplementary data saved.", "تم حفظ البيانات التكميلية."));
    await reload();
  };

  // Only the history is refreshed: typed changes and the version they are based on stay as they are.
  const addDocsUpdate = async (houseId, text) => {
    try {
      await customsClearanceService.addDocsUpdate(shipmentId, houseId, text);
      const fresh = await customsClearanceService.getSupplementary(shipmentId);
      const history = new Map(fresh.houses.map((h) => [h.houseId, h.docsUpdates]));
      setLoaded((l) => ({
        ...l,
        saved: { ...l.saved, houses: l.saved.houses.map((h) => ({ ...h, docsUpdates: history.get(h.houseId) || h.docsUpdates })) },
      }));
      return true;
    } catch (err) {
      toast(apiError(err), true);
      return false;
    }
  };

  const BackIcon = lang === "ar" ? ArrowRight : ArrowLeft;
  const backButton = (
    <button type="button" onClick={() => discardThen(onBack)} className={BTN_PLAIN}>
      <BackIcon size={14} />
      {t("Back to list", "رجوع للقائمة")}
    </button>
  );

  if (!loaded || !draft)
    return (
      <div className="ccl-tw">
        <div className="space-y-4">
          {backButton}
          <p role={error ? "alert" : "status"} className={`${CARD} p-8 text-center text-sm ${error ? "text-rose-600" : "text-slate-500"}`}>
            {error || t("Loading…", "جاري التحميل…")}
          </p>
        </div>
      </div>
    );

  const { ship, saved } = loaded;
  const canEdit = hasPermission(user, CUSTOMS_PERMISSIONS.edit) && !ship.isDeleted;
  const houses = mainHouses(ship);
  const days = customsDays(ship.oceanImportDetails?.ataDate, draft.customsReleasedDate);

  return (
    <div className="ccl-tw">
      <div className="space-y-4 text-slate-800" id="supplementaryEditor">
        <div className={`${CARD} sticky top-[84px] z-20 p-4 flex flex-wrap items-center justify-between gap-3`}>
          <div className="flex flex-wrap items-center gap-3">
            {backButton}
            <div>
              <h2 className="text-base font-bold text-slate-900">
                MB/L {ship.oceanImportDetails?.mbl}
                <span className={`ms-2 px-2 py-0.5 rounded-full text-[11px] font-semibold ${ship.status === "Closed" ? "bg-slate-100 text-slate-600" : "bg-emerald-50 text-emerald-700"}`}>
                  {statusName(ship.status)}
                </span>
              </h2>
              <p className="text-[11px] text-slate-500">
                {saved.updatedAtUtc
                  ? t("Last saved: ", "آخر حفظ: ") + stamp(saved.updatedAtUtc) + " · " + saved.updatedBy
                  : t("No supplementary data saved yet", "لسه مفيش بيانات تكميلية محفوظة")}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {dirty && <span className="text-[11px] font-semibold text-amber-700">{t("Unsaved changes", "تعديلات لم تُحفظ")}</span>}
            <button type="button" disabled={busy} onClick={() => discardThen(reload)} className={BTN_PLAIN}>
              <RefreshCw size={13} className={busy ? "animate-spin" : ""} />
              {t("Reload", "إعادة تحميل")}
            </button>
            {canEdit && !editing && (
              <button type="button" disabled={busy} onClick={() => setEditing(true)} className={BTN_MAIN}>
                <Pencil size={14} />
                {t("Edit", "تعديل")}
              </button>
            )}
            {editing && (
              <>
                <button type="button" disabled={busy} onClick={() => discardThen(() => show(loaded))} className={BTN_PLAIN}>
                  {t("Cancel", "إلغاء")}
                </button>
                <button type="button" disabled={busy || !dirty} onClick={save} className={BTN_MAIN}>
                  <Save size={14} />
                  {t("Save", "حفظ")}
                </button>
              </>
            )}
          </div>
        </div>

        <section className={CARD + " p-4 space-y-4"}>
          <SectionTitle>{t("Shipment · entered once", "الشحنة · بتتكتب مرة واحدة")}</SectionTitle>
          <MainData keys={MAIN_SHIPMENT_KEYS} valueOf={(key) => (key === "containerType" ? containerSummary(ship, fmt) : mainValue(ship, key))}>
            {houses.map((h, i) => (
              <EntryStatus
                key={h.id}
                house={houses.length > 1 ? t(`House ${i + 1}`, `هاوس ${i + 1}`) + " · " + fmt.clientName(h.clientId) : ""}
                main={h}
                updates={loaded.entryUpdates.get(h.id) || []}
              />
            ))}
          </MainData>
          <div className={GRID}>
            {SHIPMENT_FIELDS.map((f) => (
              <Labeled key={f.key} f={f} id={"s-" + f.key}>
                {f.type === "select" ? (
                  <SelectField id={"s-" + f.key} fieldKey={f.key} value={draft[f.key]} disabled={!editing || busy} onChange={setField} />
                ) : f.type === "calculated" ? (
                  <input
                    id={"s-" + f.key}
                    className={INPUT}
                    disabled
                    value={days ?? ""}
                    placeholder={t("Calculated automatically", "بيتحسب تلقائي")}
                  />
                ) : (
                  <Input id={"s-" + f.key} f={f} value={draft[f.key]} disabled={!editing || busy} onChange={(v) => setField(f.key, v)} />
                )}
              </Labeled>
            ))}
          </div>
        </section>

        <section className={CARD + " p-4 space-y-4"}>
          <SectionTitle>
            {draft.houses.length > 1
              ? t(`Houses of this shipment (${draft.houses.length})`, `هاوسات الشحنة (${draft.houses.length})`)
              : t("Client & documents", "العميل والمستندات")}
          </SectionTitle>
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-xs" id="supplementaryHouses">
              <thead className="bg-slate-50">
                <tr>
                  <th className={TH}>{draft.houses.length > 1 ? t("House", "الهاوس") : t("Client", "العميل")}</th>
                  {HOUSE_FIELDS.map((f) => (
                    <th key={f.key} className={TH}>{fmt.label(f)}</th>
                  ))}
                  <th className={TH}>{t("Daily updates", "التحديثات اليومية")}</th>
                </tr>
              </thead>
              <tbody>
                {draft.houses.map((h, i) => (
                  <HouseRow
                    key={h.houseId}
                    index={i}
                    single={draft.houses.length === 1}
                    main={houses.find((x) => x.id === h.houseId) || {}}
                    house={h}
                    updates={saved.houses.find((x) => x.houseId === h.houseId)?.docsUpdates || []}
                    canEdit={canEdit}
                    locked={!editing || busy}
                    onChange={(key, v) => setHouseField(i, key, v)}
                    onAddUpdate={(text) => addDocsUpdate(h.houseId, text)}
                  />
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}

/** One house: who it belongs to, its inputs, and (when opened) its daily updates. */
function HouseRow({ index, single, main, house, updates, canEdit, locked, onChange, onAddUpdate }) {
  const { fmt } = useApp();
  const { t, fmtN, clientName } = fmt;
  const [open, setOpen] = useState(false);
  const identity = [main.factory, main.acidNumber && "ACID " + main.acidNumber, main.hbl && "HB/L " + main.hbl].filter(Boolean);

  return (
    <>
      <tr className="border-t border-slate-200 align-top" data-house={index + 1}>
        <td className="p-2 min-w-[165px]">
          {!single && <span className="block text-[11px] font-bold text-[#0f4c81]">{t(`House ${index + 1}`, `هاوس ${index + 1}`)}</span>}
          <span className="block font-semibold text-slate-800">{clientName(main.clientId)}</span>
          {identity.map((text) => (
            <span key={text} className="block text-[10.5px] text-slate-500">{text}</span>
          ))}
        </td>
        {HOUSE_FIELDS.map((f) => (
          <td key={f.key} className="p-2" style={{ minWidth: f.type === "note" ? 140 : f.type === "date" ? 132 : 100 }}>
            <Input id={`h${index}-${f.key}`} label={fmt.label(f)} f={f} value={house[f.key]} disabled={locked} onChange={(v) => onChange(f.key, v)} />
          </td>
        ))}
        <td className="p-2 min-w-[125px]">
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
            className={BTN + " w-full bg-white border-sky-200 text-sky-800 hover:bg-sky-50"}
          >
            <ChevronDown size={13} className={open ? "rotate-180" : ""} />
            {t("Updates", "التحديثات")} ({fmtN(updates.length)})
          </button>
          {updates[0] && <span className="mt-1 block max-w-[125px] truncate text-[10.5px] text-slate-500" dir="auto" title={updates[0].updateText}>{updates[0].updateText}</span>}
        </td>
      </tr>
      {open && (
        <tr className="bg-slate-50/60">
          <td colSpan={HOUSE_FIELDS.length + 2} className="p-3 space-y-3">
            <DocsUpdates updates={updates} canEdit={canEdit} onAdd={onAddUpdate} />
          </td>
        </tr>
      )}
    </>
  );
}

// Data Entry updates shown before "Show all": the latest one.
const FIRST_UPDATES = 1;

/** Read-only, as written in Data Entry: the house's current stage and its updates, newest first. */
function EntryStatus({ house, main, updates }) {
  const { fmt } = useApp();
  const { t, stamp } = fmt;
  const [all, setAll] = useState(false);
  const shown = all ? updates : updates.slice(0, FIRST_UPDATES);
  return (
    <div className="mt-3 pt-3 border-t border-slate-200 grid grid-cols-1 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-3" data-entry-status>
      <div className="min-w-0">
        {house && <p className="mb-2 text-[11px] font-bold text-[#0f4c81]">{house}</p>}
        <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-2">
          {ENTRY_HOUSE_KEYS.map((key) => {
            const f = fieldOf(key);
            return (
              <div key={key} className="min-w-0">
                <dt className="text-[10.5px] text-slate-400">{fmt.label(f)}</dt>
                <dd className="text-xs font-semibold text-slate-700 break-words" dir="auto">{fmt.display(main[key], f)}</dd>
              </div>
            );
          })}
          <div className="min-w-0 col-span-full">
            <dt className="text-[10.5px] text-slate-400">{t("Current stage", "المرحلة الحالية")}</dt>
            <dd className="text-xs font-semibold text-slate-700 break-words" dir="auto">{main.currentStage ? fmt.optionLabel(main.currentStage) : "—"}</dd>
          </div>
        </dl>
      </div>
      <div className="min-w-0">
        <p className="mb-1 text-[10.5px] text-slate-400">
          {t("Latest updates", "آخر التحديثات")} ({fmt.fmtN(updates.length)})
        </p>
        {updates.length ? (
          <>
            <ol className="max-h-72 overflow-y-auto divide-y divide-slate-100">
              {shown.map((u) => (
                // dir="auto" on the item: the date goes on the same side as its text (Arabic right, English left).
                <li key={u.id} className="py-1" dir="auto">
                  <p className="text-xs font-semibold text-slate-700 whitespace-pre-wrap break-words">{u.updateText}</p>
                  <p className="text-[10.5px] text-slate-400">{stamp(u.updatedAtUtc)} · {u.updatedBy}</p>
                </li>
              ))}
            </ol>
            {updates.length > FIRST_UPDATES && (
              <button type="button" onClick={() => setAll(!all)} className="mt-1 text-[11px] font-semibold text-sky-700 hover:underline cursor-pointer">
                {all ? t("Show less", "عرض أقل") : t(`Show all (${fmt.fmtN(updates.length)})`, `عرض الكل (${fmt.fmtN(updates.length)})`)}
              </button>
            )}
          </>
        ) : (
          <p className="text-xs text-slate-400">{t("No updates yet.", "لا توجد تحديثات بعد.")}</p>
        )}
      </div>
    </div>
  );
}

function SectionTitle({ children }) {
  return <h3 className="text-sm font-bold text-[#0f4c81] border-s-4 border-sky-500 ps-2">{children}</h3>;
}

function MainData({ keys, valueOf, children }) {
  const { fmt } = useApp();
  return (
    <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
      <p className="mb-2 flex items-center gap-1 text-[10.5px] font-semibold text-slate-400">
        <Lock size={11} />
        {fmt.t("Main data · read-only", "البيانات الأساسية · للقراءة فقط")}
      </p>
      <dl className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-x-4 gap-y-2">
        {keys.map((key) => {
          const f = fieldOf(key);
          return (
            <div key={key} className="min-w-0">
              <dt className="text-[10.5px] text-slate-400">{fmt.label(f)}</dt>
              <dd className="text-xs font-semibold text-slate-700 break-words" dir="auto">{fmt.display(valueOf(key), f)}</dd>
            </div>
          );
        })}
      </dl>
      {children}
    </div>
  );
}

function Labeled({ f, id, children }) {
  const { fmt } = useApp();
  return (
    <div>
      <label htmlFor={id} className="block mb-1 text-[11px] font-semibold text-slate-600">{fmt.label(f)}</label>
      {children}
    </div>
  );
}

function Input({ id, f, label, value, disabled, onChange }) {
  const props = { id, "aria-label": label, className: INPUT, value, disabled, maxLength: f.max, onChange: (e) => onChange(e.target.value) };
  if (f.type === "note") return <textarea {...props} rows={2} dir="auto" />;
  if (f.type === "date") return <input {...props} type="date" />;
  return <input {...props} type="text" dir="auto" inputMode={f.type === "money" ? "decimal" : undefined} />;
}

// Memoized: the POL list has every world port, too many to rebuild on each keystroke in another field.
const SelectField = memo(function SelectField({ id, fieldKey, value, disabled, onChange }) {
  return <OptionSelect id={id} k="OceanImport" fieldKey={fieldKey} value={value} disabled={disabled} onChange={(v) => onChange(fieldKey, v)} />;
});

function DocsUpdates({ updates, canEdit, onAdd }) {
  const { fmt } = useApp();
  const { t, stamp } = fmt;
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const add = async () => {
    if (!text.trim() || busy) return;
    setBusy(true);
    if (await onAdd(text.trim())) setText("");
    setBusy(false);
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-2" data-docs-updates>
      <p className="text-[11px] font-semibold text-slate-600">
        {t("Daily updates", "التحديثات اليومية")}
      </p>
      {canEdit && (
        <div className="flex gap-2">
          <input
            className={INPUT}
            dir="auto"
            maxLength={4000}
            value={text}
            disabled={busy}
            aria-label={t("New update", "تحديث جديد")}
            placeholder={t("Write today's update…", "اكتب تحديث النهارده…")}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && add()}
          />
          <button type="button" disabled={busy || !text.trim()} onClick={add} className={BTN + " shrink-0 bg-white border-sky-200 text-sky-800 hover:bg-sky-50"}>
            <Plus size={13} />
            {t("Add update", "إضافة تحديث")}
          </button>
        </div>
      )}
      {updates.length ? (
        <ol className="max-h-56 overflow-y-auto divide-y divide-slate-100">
          {updates.map((u) => (
            <li key={u.id} className="py-1.5" dir="auto">
              <p className="text-xs text-slate-800 whitespace-pre-wrap break-words">{u.updateText}</p>
              <p className="text-[10.5px] text-slate-400">{stamp(u.updatedAtUtc)} · {u.updatedBy}</p>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-[11px] text-slate-400">{t("No updates yet.", "لا توجد تحديثات بعد.")}</p>
      )}
    </div>
  );
}
