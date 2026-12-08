import { useState } from "react";
import C from "../lib/core.js";
import { fieldColor } from "../lib/format.js";
import {
  MAX_HOUSES, MIN_HOUSES, factoriesOf, houseCount, houseKey, houseRows, isConsolidation, shipmentTypeIssues, typeFields,
} from "../lib/shipmentTypes.js";
import { FOCUS_ROW_EVENT } from "../lib/alertText.js";
import { useApp } from "../appContext.js";
import OptionSelect from "./OptionSelect.jsx";
import { ValidationErrorsDialog } from "./dialogs/TableDialogs.jsx";

// Number inputs start at 0 so the user has to enter the real value (the API requires at least 1).
const NUMBER_DEFAULT = "0";
const DROPDOWN_KEYS = [...C.dropdownKeys, "shipmentType", "factory"];
// In a Consolidation these are entered once per house instead of once per shipment.
const HOUSE_KEYS = ["clientId", "factory", "acidNumber"];

/** POST body: CreateCustomsShipmentRequest. The create-form fields go into the report's details object, same names. */
function createPayload(kind, row, draft) {
  const details = Object.fromEntries(C.entryKeys[kind].filter((key) => key !== "clientId").map((key) => [key, row[key]]));
  if (kind === "OceanImport") {
    const houses = houseRows(draft).map((h) => ({ clientId: h.clientId, factory: h.factory || null, acidNumber: C.clean(h.acidNumber) }));
    details.shipmentType = draft.shipmentType;
    details.factory = (houses.length ? houses[0].factory : draft.factory) || null;
    details.houses = houses.length ? houses : null;
  }
  return { reportType: kind, clientId: row.clientId, [C.DETAILS[kind]]: details };
}

function EntryField({ f, id = f.key, kind, value, context, error, disabled, placeholder, required = true, onChange }) {
  const { label, typeLabel } = useApp().fmt;
  const cls = error ? "errorfield" : undefined;
  return (
    <div className={"opf" + (disabled ? " inactive" : "")} id={"wrap-" + id} style={{ "--gc": fieldColor(f) }}>
      <label htmlFor={"f-" + id}>
        {label(f)} <small className="optype">{typeLabel(f)}</small>
        {required && !disabled && <span className="req">*</span>}
      </label>
      {DROPDOWN_KEYS.includes(f.key) ? (
        <OptionSelect id={"f-" + id} className={cls} k={kind} fieldKey={f.key} value={value} context={context} required={required} disabled={disabled} onChange={onChange} />
      ) : (
        <input
          id={"f-" + id}
          className={cls}
          type={f.type === "date" ? "date" : "text"}
          inputMode={f.type === "number" || f.key === "acidNumber" ? "numeric" : undefined}
          maxLength={f.key === "acidNumber" ? 19 : 120}
          value={value}
          required={required}
          disabled={disabled}
          placeholder={placeholder}
          autoComplete="off"
          dir="auto"
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </div>
  );
}

/** Essential red-header fields. They lock once the shipment is created. */
export default function EntryForm({ collapsed, setCollapsed }) {
  const { fmt, kind, allowedReportTypes, drafts, setDrafts, createShipment, toast, openDialog, lookups } = useApp();
  const { t, message } = fmt;
  const [errors, setErrors] = useState([]);
  const [busy, setBusy] = useState(false);
  const draft = drafts[kind] || {};
  const schema = C.schemas[kind];
  const isImport = kind === "OceanImport";
  const consolidation = isImport && isConsolidation(draft);
  const setValue = (key, v) =>
    setDrafts((d) => {
      const cur = d[kind] || {};
      const next = { ...cur, [key]: v };
      if (key === "pod" && cur.pod !== v) next.terminal = "";
      if (key === "clientId" && cur.clientId !== v) next.factory = "";
      return { ...d, [kind]: next };
    });
  const setHouse = (index, key, v) =>
    setDrafts((d) => {
      const cur = d[kind] || {};
      const houses = [...(cur.houses || [])];
      const house = houses[index] || {};
      houses[index] = { ...house, [key]: v };
      if (key === "clientId" && house.clientId !== v) houses[index].factory = "";
      return { ...d, [kind]: { ...cur, houses } };
    });
  const inputValue = (key, f) => draft[key] ?? (f.type === "number" ? NUMBER_DEFAULT : "");

  const reset = () => {
    setDrafts((d) => ({ ...d, [kind]: {} }));
    setErrors([]);
  };

  const submit = async (e) => {
    e.preventDefault();
    // New shipments only go to the active report, and only when the user may open it (the API checks too).
    if (busy || !allowedReportTypes.includes(kind)) return;
    const row = {};
    for (const key of C.entryKeys[kind]) {
      const f = schema.fields.find((x) => x.key === key);
      const v = C.clean(inputValue(key, f));
      row[key] = f.type === "number" && /^\d+$/.test(v) ? Number(v) : v;
    }
    if (consolidation) {
      const first = houseRows(draft)[0] || {};
      row.clientId = C.clean(first.clientId);
      row.acidNumber = C.clean(first.acidNumber);
    }
    const found = [
      ...(isImport ? shipmentTypeIssues(draft, lookups, t) : []),
      ...C.issues(kind, row)
        .filter((x) => !(consolidation && HOUSE_KEYS.includes(x.key))) // reported per house
        .map((x) => ({ key: x.key, text: message(x, kind) })),
    ];
    setErrors(found);
    if (found.length) {
      document.getElementById("f-" + found[0].key)?.focus();
      openDialog(<ValidationErrorsDialog errors={found.map((x) => x.text)} />);
      return;
    }
    setBusy(true);
    const result = await createShipment(createPayload(kind, row, draft));
    setBusy(false);
    if (!result.ok) {
      openDialog(<ValidationErrorsDialog errors={String(result.error).split("\n").filter(Boolean)} />);
      return;
    }
    reset();
    // The table is sorted by ETA, so point at the new row: highlight it, open its houses and scroll to it.
    window.dispatchEvent(new CustomEvent(FOCUS_ROW_EVENT, { detail: { id: result.value } }));
    const mbl = row.mbl ? " " + row.mbl : "";
    toast(t(`Shipment${mbl} created. Entry fields are now locked.`, `تم إنشاء الشحنة${mbl}. حقول الإدخال اتقفلت في الجدول.`));
  };

  const errorKeys = new Set(errors.map((e) => e.key));

  if (!schema || !allowedReportTypes.includes(kind)) return null;

  const fieldOf = (key) => typeFields[key] || schema.fields.find((f) => f.key === key);
  const shipmentField = (key, props) => {
    const f = fieldOf(key);
    return (
      <EntryField key={kind + key} f={f} kind={kind} value={inputValue(key, f)} context={{ pod: draft.pod, clientId: draft.clientId }} error={errorKeys.has(key)} onChange={(v) => setValue(key, v)} {...props} />
    );
  };
  const noFactories = (clientId) => !factoriesOf(lookups, clientId).length;

  return (
    <div className="opwrap">
      <form className={"opcard" + (collapsed ? " closed" : "")} id="opForm" noValidate onSubmit={submit}>
        <div className="ophead">
          <div>
            <div className="opref" id="opRef">{t("New shipment", "شحنة جديدة")}</div>
            <div className="opsub">{t("Essential fields · All active inputs are required", "الحقول الأساسية · كل الحقول المفعلة مطلوبة")}</div>
          </div>
          <button type="button" className="ebtn" id="collapseForm" onClick={() => setCollapsed(!collapsed)}>
            {collapsed ? t("Show inputs", "إظهار الإدخال") : t("Hide inputs", "إخفاء الإدخال")}
          </button>
        </div>
        <div className="opgrid" id="opGrid">
          {isImport && shipmentField("shipmentType")}
          {isImport &&
            shipmentField("numberOfHouses", {
              disabled: !consolidation,
              value: consolidation ? (draft.numberOfHouses ?? "") : "",
              placeholder: consolidation ? `${MIN_HOUSES} – ${MAX_HOUSES}` : t("Consolidation only", "للـ Consolidation فقط"),
            })}
          {C.entryKeys[kind]
            .filter((key) => !(consolidation && HOUSE_KEYS.includes(key)))
            .flatMap((key) =>
              isImport && key === "clientId"
                ? [shipmentField(key), shipmentField("factory", { disabled: noFactories(draft.clientId) })]
                : [shipmentField(key)],
            )}
        </div>
        {consolidation && houseCount(draft) > 0 && (
          <div className="ophouses">
            {houseRows(draft).map((house, i) => (
              <div className="ophouse" key={i} role="group" aria-label={t(`House ${i + 1}`, `هاوس ${i + 1}`)}>
                <b className="ophouse-no">{t(`House ${i + 1}`, `هاوس ${i + 1}`)}</b>
                {HOUSE_KEYS.map((key) => (
                  <EntryField
                    key={key}
                    f={fieldOf(key)}
                    id={houseKey(i, key)}
                    kind={kind}
                    value={house[key] ?? ""}
                    context={{ clientId: house.clientId }}
                    error={errorKeys.has(houseKey(i, key))}
                    disabled={key === "factory" && noFactories(house.clientId)}
                    onChange={(v) => setHouse(i, key, v)}
                  />
                ))}
              </div>
            ))}
          </div>
        )}
        <div className="opfoot">
          <button type="submit" className="ebtn go" disabled={busy}>
            {busy ? t("Creating…", "جاري الإنشاء…") : t("＋ Create shipment", "＋ إنشاء شحنة")}
          </button>
          <button type="button" className="ebtn" onClick={reset} disabled={busy}>{t("Reset inputs", "مسح الإدخال")}</button>
          <span className="ophint">
            {t(
              "Entry fields lock after creation, except the ETA date and the Ocean import clearance type. Complete follow-up fields in the table with Edit.",
              "حقول الإدخال بتتقفل بعد الإنشاء، ماعدا تاريخ الوصول المتوقع ونوع البيان في الوارد البحري. كمّل المتابعة من الجدول بزرار تعديل.",
            )}
          </span>
        </div>
      </form>
    </div>
  );
}
