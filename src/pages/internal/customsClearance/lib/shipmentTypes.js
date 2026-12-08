// Ocean Import shipment types and houses (create form and table). Values match the API's OceanImportShipmentType.
import C from "./core.js";

export const SHIPMENT_TYPE_LABELS = {
  BackToBack: ["Back to Back", "Back to Back"],
  Direct: ["Direct", "Direct"],
  Consolidation: ["Consolidation", "Consolidation"],
  Lcl: ["LCL", "LCL"],
};
export const isConsolidation = (draft) => draft?.shipmentType === "Consolidation";

// In a Consolidation these are kept per house; every other field is kept once per shipment.
export const HOUSE_EDIT_KEYS = ["certificateNumber", "track", "customsDeclarations", "hbl", "commodity", "missingDocs", "inspectionDate", "currentStage"];
export const HOUSE_FIELD_KEYS = ["clientId", "factory", "acidNumber", ...HOUSE_EDIT_KEYS, "latestUpdate"];
/** API row with several houses. */
export const hasHouses = (row) => isConsolidation(row) && (row.houses?.length || 0) > 1;

/** Edit draft of the houses after the first one (the first is the shipment's own fields). */
export const houseDrafts = (row) =>
  hasHouses(row) ? row.houses.slice(1).map((h) => ({ ...h, ...Object.fromEntries(HOUSE_EDIT_KEYS.map((key) => [key, h[key] ?? ""])) })) : [];

/** PUT body of those houses; null when the shipment has a single house. */
export const housesPayload = (houses) =>
  houses?.length
    ? houses.map((h) => ({ id: h.id, ...Object.fromEntries(HOUSE_EDIT_KEYS.map((key) => [key, C.clean(h[key]) || null])) }))
    : null;

/** Table columns: the report fields plus Shipment type (after Shipment #) and Factory (after the client). */
export function withTypeFields(kind, fields) {
  if (kind !== "OceanImport") return fields;
  const out = [...fields];
  out.splice(out.findIndex((f) => f.key === "shipmentNumber") + 1, 0, typeFields.shipmentType);
  // Client hidden: Factory goes right after Shipment type.
  const after = out.some((f) => f.key === "clientId") ? "clientId" : "shipmentType";
  out.splice(out.findIndex((f) => f.key === after) + 1, 0, typeFields.factory);
  return out;
}

/** What the shipment row shows for a per-house field: the shared value, or how many houses have one. */
export function houseSummary(houses, f, fmt) {
  const values = houses.map((h) => C.clean(h[f.key]));
  const filled = values.filter(Boolean);
  const distinct = [...new Set(filled)];
  if (!filled.length) return "—";
  if (distinct.length === 1 && filled.length === houses.length) return fmt.display(distinct[0], f);
  if (f.key === "clientId") return fmt.display(distinct[0], f) + " +" + fmt.fmtN(distinct.length - 1);
  return fmt.t(`${filled.length} of ${houses.length} houses`, `${filled.length} من ${houses.length} هاوس`);
}

// Same limits as CreateCustomsShipmentCommandValidator.
export const MIN_HOUSES = 2;
export const MAX_HOUSES = 50;

export const typeFields = {
  shipmentType: { key: "shipmentType", en: "Shipment type", ar: "نوع الشحنة", type: "text", group: 0 },
  numberOfHouses: { key: "numberOfHouses", en: "Number of houses", ar: "عدد الهاوس", type: "number", group: 0 },
  factory: { key: "factory", en: "Factory", ar: "المصنع", type: "text", group: 0 },
};

/** Valid house count of a Consolidation draft; 0 when it is blank or out of range. */
export function houseCount(draft) {
  const n = Number(C.clean(draft?.numberOfHouses));
  return isConsolidation(draft) && Number.isInteger(n) && n >= MIN_HOUSES && n <= MAX_HOUSES ? n : 0;
}

/** One row per house. Rows hidden by lowering the count keep their values until the form is reset. */
export const houseRows = (draft) => Array.from({ length: houseCount(draft) }, (_, i) => draft.houses?.[i] || {});

export const factoriesOf = (lookups, clientId) =>
  (clientId && (lookups.clients || []).find((c) => String(c.id).toLowerCase() === String(clientId).toLowerCase())?.factories) || [];

export const houseKey = (index, key) => `house-${index}-${key}`;

/** Errors as { key, text }; key is the input id without "f-". */
export function shipmentTypeIssues(draft, lookups, t) {
  const errors = [];
  if (!C.clean(draft.shipmentType)) errors.push({ key: "shipmentType", text: t("Shipment type is required.", "نوع الشحنة مطلوب.") });
  if (!isConsolidation(draft)) {
    if (factoriesOf(lookups, draft.clientId).length && !C.clean(draft.factory))
      errors.push({ key: "factory", text: t("Factory is required for this client.", "المصنع مطلوب للعميل ده.") });
    return errors;
  }

  const rows = houseRows(draft);
  if (!rows.length)
    errors.push({
      key: "numberOfHouses",
      text: t(`Number of houses must be from ${MIN_HOUSES} to ${MAX_HOUSES}.`, `عدد الهاوس لازم يكون من ${MIN_HOUSES} إلى ${MAX_HOUSES}.`),
    });
  const seen = new Map();
  rows.forEach((house, i) => {
    const name = t(`House ${i + 1}: `, `هاوس ${i + 1}: `);
    const acid = C.clean(house.acidNumber);
    if (!C.clean(house.clientId)) errors.push({ key: houseKey(i, "clientId"), text: name + t("client is required.", "العميل مطلوب.") });
    if (factoriesOf(lookups, house.clientId).length && !C.clean(house.factory))
      errors.push({ key: houseKey(i, "factory"), text: name + t("factory is required for this client.", "المصنع مطلوب للعميل ده.") });
    if (!/^\d{19}$/.test(acid))
      errors.push({ key: houseKey(i, "acidNumber"), text: name + t("ACID must contain exactly 19 digits.", "رقم ACID لازم يكون 19 رقم بالضبط.") });
    else if (seen.has(acid))
      errors.push({
        key: houseKey(i, "acidNumber"),
        text: name + t(`same ACID as house ${seen.get(acid) + 1}.`, `نفس رقم ACID بتاع هاوس ${seen.get(acid) + 1}.`),
      });
    else seen.set(acid, i);
  });
  return errors;
}
