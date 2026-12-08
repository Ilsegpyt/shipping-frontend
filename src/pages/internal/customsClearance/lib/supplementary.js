// Ocean Import supplementary data: fields, draft and PUT body. Keys match the API (OceanImportSupplementaryDto).
import C from "./core.js";

// Same list as UpdateOceanImportSupplementaryCommandValidator.
export const INCOTERMS = ["EXW", "FCA", "FAS", "FOB", "CFR", "CIF", "CPT", "CIP", "DAP", "DPU", "DDP"];

// Kept once per shipment. Total customs days is calculated and never sent.
export const SHIPMENT_FIELDS = [
  { key: "incoterms", en: "Incoterms", ar: "Incoterms", type: "select" },
  { key: "pol", en: "POL", ar: "ميناء الشحن", type: "select" },
  { key: "customsStartDate", en: "Customs Start Date", ar: "تاريخ بداية الجمارك", type: "date" },
  { key: "customsReleasedDate", en: "Customs Released Date", ar: "تاريخ الإفراج الجمركي", type: "date" },
  { key: "totalCustomsDays", en: "Total Customs Days", ar: "إجمالي أيام الجمارك", type: "calculated" },
  { key: "deliverToFactoryDate", en: "Deliver to the Factory", ar: "التسليم للمصنع", type: "date" },
  { key: "dthcPaidDate", en: "DTHC Paid", ar: "سداد DTHC", type: "date" },
];

// Kept per house.
export const HOUSE_FIELDS = [
  { key: "shipper", en: "Shipper", ar: "الشاحن", type: "text", max: 300 },
  { key: "invoice", en: "Invoice", ar: "الفاتورة", type: "text", max: 200 },
  { key: "ciValueUsd", en: "CI Value (USD)", ar: "قيمة الفاتورة (دولار)", type: "money", max: 20 },
  { key: "receivedDocs", en: "Received DOCS (BL / PL / CI)", ar: "استلام المستندات (BL / PL / CI)", type: "note", max: 2000 },
  { key: "receivedForm4Date", en: "Received Form 4", ar: "استلام نموذج 4", type: "date" },
  { key: "unreceivedDocs", en: "Unreceived DOCS", ar: "مستندات لم تُستلم", type: "note", max: 2000 },
];

const SAVED_SHIPMENT_KEYS = SHIPMENT_FIELDS.filter((f) => f.type !== "calculated").map((f) => f.key);
const HOUSE_KEYS = HOUSE_FIELDS.map((f) => f.key);
const pick = (source, keys) => Object.fromEntries(keys.map((key) => [key, source?.[key] == null ? "" : String(source[key])]));

export const draftOf = (saved) => ({
  ...pick(saved, SAVED_SHIPMENT_KEYS),
  houses: saved.houses.map((h) => ({ houseId: h.houseId, ...pick(h, HOUSE_KEYS) })),
});

export const isDirty = (saved, draft) => JSON.stringify(draftOf(saved)) !== JSON.stringify(draft);

/** ATA date to released date, the ATA day included; null until both are known (same rule as the API). */
export const customsDays = (ataDate, released) =>
  ataDate && released && released >= ataDate ? Math.round((Date.parse(released) - Date.parse(ataDate)) / 864e5) + 1 : null;

const amount = (v) => C.clean(v).replace(/,/g, "");

export function supplementaryIssues(draft, t) {
  const errors = [];
  if (draft.customsStartDate && draft.customsReleasedDate && draft.customsReleasedDate < draft.customsStartDate)
    errors.push(t("Customs Released Date cannot be before Customs Start Date.", "تاريخ الإفراج مينفعش يكون قبل تاريخ بداية الجمارك."));
  draft.houses.forEach((h, i) => {
    const v = amount(h.ciValueUsd);
    if (v && !/^\d{1,13}(\.\d{1,2})?$/.test(v)) {
      const house = draft.houses.length > 1 ? t(`House ${i + 1}: `, `هاوس ${i + 1}: `) : "";
      errors.push(house + t("CI Value must be a number with up to 2 decimals.", "قيمة الفاتورة لازم تكون رقم، وبحد أقصى رقمين بعد العلامة."));
    }
  });
  return errors;
}

const body = (source, keys) => Object.fromEntries(keys.map((key) => [key, C.clean(source[key]) || null]));

export const supplementaryPayload = (version, draft) => ({
  version,
  ...body(draft, SAVED_SHIPMENT_KEYS),
  houses: draft.houses.map((h) => ({
    houseId: h.houseId,
    ...body(h, HOUSE_KEYS),
    ciValueUsd: amount(h.ciValueUsd) ? Number(amount(h.ciValueUsd)) : null,
  })),
});
