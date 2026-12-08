import SearchableSelect from "../../../../components/common/SearchableSelect.jsx";
import { dropdownOptions } from "../lib/format.js";
import { useApp } from "../appContext.js";

const LOOKUP_KEYS = ["clientId", "pod", "pol", "shippingLine", "terminal"];

/**
 * Smart-search dropdown for client / POD / POL / shipping line / terminal / stage / clearance / container type / track.
 * Platform values only (no free text). The list renders at most 50 rows and searches English and Arabic aliases.
 * Wrapped in a .ccl-tw island so the page's scoped CSS does not override the component's own styling;
 * its menu is portaled to <body>, outside .ccl-root, so nothing in the page clips it.
 */
export default function OptionSelect({ id, className = "", k, fieldKey, value, required, disabled, onChange, context }) {
  const { fmt, lookups } = useApp();
  const { t } = fmt;
  const options = dropdownOptions(fieldKey, k, lookups, fmt, value, context);
  const loading = !lookups.loaded && LOOKUP_KEYS.includes(fieldKey);

  // Terminal stays locked until a POD is chosen, then lists only that port's terminals.
  const needsPod = fieldKey === "terminal" && !String(context?.pod || "").trim();
  const placeholder = loading
    ? t("Loading…", "جاري التحميل…")
    : needsPod
      ? t("Select POD first", "اختر الميناء أولاً")
      : fieldKey === "terminal" && !options.length
        ? t("No terminals for port", "لا توجد محطات لهذا الميناء")
        : fieldKey === "factory" && !options.length
          ? context?.clientId
            ? t("No factories", "لا توجد مصانع")
            : t("Select client first", "اختر العميل أولاً")
        : required
          ? t("Select", "اختر")
          : "—";
  const invalid = /\berrorfield\b/.test(className);

  return (
    <div className={"ccl-tw ccl-ss" + (invalid ? " ccl-ss-error" : "")}>
      <SearchableSelect
        id={id}
        variant="filter"
        value={value ?? ""}
        options={options}
        placeholder={placeholder}
        required={required}
        disabled={disabled || needsPod || loading}
        maxResults={50}
        emptyMessage={t("No matching results", "لا توجد نتائج مطابقة")}
        onChange={(val) => onChange(val || "")}
      />
    </div>
  );
}
