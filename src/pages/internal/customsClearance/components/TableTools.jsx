import { useEffect, useRef } from "react";
import { allFields, newRule, PAGE_SIZES } from "../lib/format.js";
import { withTypeFields } from "../lib/shipmentTypes.js";
import { useApp } from "../appContext.js";
import { copySelected } from "./actions.jsx";
import { ColumnsDialog } from "./dialogs/TableDialogs.jsx";

// Columns whose rule value is a dropdown of values that exist in this tab (GET /filter-options).
const FACETS = {
  shipmentType: "shipmentTypes",
  clientId: "clients",
  factory: "factories",
  pod: "pods",
  pol: "pols",
  shippingLine: "shippingLines",
  terminal: "terminals",
  containerType: "containerTypes",
  clearanceType: "clearanceTypes",
  certificationType: "certificationTypes",
  track: "tracks",
  currentStage: "currentStages",
  customsArea: "customsAreas",
};
// The tab already fixes the status, and client names live in another module: no rule / sort on them.
const NO_RULE = new Set(["status"]);
const NO_SORT = new Set(["status", "clientId"]);
const JOINS = ["AND", "OR", "NOT"];

/** One rule's value control: faceted dropdown, date, number or text, depending on the column. */
function RuleValue({ field, value, options, onChange }) {
  const { fmt } = useApp();
  const { t, clientName, optionLabel, clearanceName, certificationName, trackLabel } = fmt;
  const facet = FACETS[field.key];

  if (facet) {
    const list = options?.[facet] || [];
    const items =
      field.key === "clientId"
        ? list.map((c) => ({ value: String(c.id), label: c.name || clientName(c.id) }))
        : list.map((v) => ({
            value: v,
            label:
              field.key === "shipmentType" ? fmt.display(v, field)
              : field.key === "clearanceType" ? clearanceName(v)
              : field.key === "certificationType" ? certificationName(v)
              : field.key === "track" ? trackLabel(v)
              : field.key === "containerType" || field.key === "pod" || field.key === "pol" ? optionLabel(v)
              : v,
          }));
    return (
      <select className="tripvalue" value={value} aria-label={t("Rule value", "قيمة الشرط")} onChange={(e) => onChange(e.target.value)}>
        <option value="">{options ? t("— any —", "— الكل —") : t("Loading…", "جاري التحميل…")}</option>
        {items.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
        {value && !items.some((o) => o.value === value) && <option value={value}>{value}</option>}
      </select>
    );
  }

  // Date and date-time columns both match the whole day.
  const type = field.type === "date" || field.type === "datetime" ? "date" : field.type === "number" ? "number" : "text";
  return (
    <input
      className="tripvalue"
      type={type}
      min={type === "number" ? 0 : undefined}
      value={value}
      maxLength={type === "text" ? 100 : undefined}
      placeholder={t("Value", "القيمة")}
      aria-label={t("Rule value", "قيمة الشرط")}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

/**
 * Toolbar: quick search (Ctrl+K), rules (+ Rule, AND / OR / NOT, ×, Clear), Sort by + direction, Fields, Copy selected.
 * Search, rules and sort all run on the server (AppState sends them with the page request).
 */
export function TableTools({ scope }) {
  const app = useApp();
  const { fmt, scopeKind, filters, setFilter, resetFilter, clearSelection, selections, openDialog, filterOptions, closedOpen } = app;
  const { t, label, typeLabel, fmtN } = fmt;
  const k = scopeKind(scope);
  const state = filters[scope];
  const fs = withTypeFields(k, allFields(k));
  const ruleFields = fs.filter((x) => !NO_RULE.has(x.key));
  const sortFields = fs.filter((x) => !NO_SORT.has(x.key));
  const p = scope === "closed" ? "c" : "o";
  const rules = state.rules?.length ? state.rules : [newRule(ruleFields[0]?.key)];
  const options = filterOptions?.[scope] || null;
  const selected = selections[scope].size;
  const searchRef = useRef(null);

  // Ctrl+K / Cmd+K focuses the quick search of this table.
  // The open table yields to the closed popup while that is shown on top of it.
  const listens = scope !== "open" || !closedOpen;
  useEffect(() => {
    if (!listens) return;
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [listens]);

  // Every search / rule / sort change starts again from page 1 with no selection.
  const change = (patch) => {
    setFilter(scope, { ...patch, page: 0 });
    clearSelection(scope);
  };
  const setRule = (i, patch) => change({ rules: rules.map((r, j) => (j === i ? { ...r, ...patch } : r)) });
  const addRule = () => change({ rules: [...rules, newRule(ruleFields[0]?.key)] });
  const removeRule = (i) => change({ rules: rules.length > 1 ? rules.filter((_, j) => j !== i) : [newRule(rules[0].k)] });

  return (
    <div id={scope + "Tools"}>
      {/* One wrapping row: quick search, rules, + Rule / Clear, Sort by + direction, Fields, Copy selected. */}
      <div className="triptools triptools-one">
        <div className="tripsearch">
          <div className="triprule tripquick">
            <span className="triptype">{t("Quick search", "بحث سريع")}</span>
            <input
              ref={searchRef}
              className="tripvalue"
              id={p + "q"}
              type="search"
              value={state.q}
              maxLength={100}
              placeholder={t("Shipment #, certificate, ACID, B/L, booking, invoice… (Ctrl+K)", "رقم العملية، الشهادة، ACID، البوليصة، الحجز، الفاتورة… (Ctrl+K)")}
              aria-label={t("Quick search", "بحث سريع")}
              onChange={(e) => change({ q: e.target.value })}
            />
          </div>
          {rules.map((r, i) => {
            const f = ruleFields.find((x) => x.key === r.k) || ruleFields[0];
            return (
              <div className="triprule" key={i}>
                {i > 0 && (
                  <select aria-label={t("Join", "الربط")} value={r.join || "AND"} onChange={(e) => setRule(i, { join: e.target.value })}>
                    {JOINS.map((j) => (
                      <option key={j} value={j}>
                        {j}
                      </option>
                    ))}
                  </select>
                )}
                <select
                  id={i === 0 ? p + "field" : undefined}
                  aria-label={t("Column", "العمود")}
                  value={f.key}
                  onChange={(e) => setRule(i, { k: e.target.value, v: "" })}
                >
                  {ruleFields.map((x) => (
                    <option key={x.key} value={x.key}>
                      {label(x)}
                    </option>
                  ))}
                </select>
                <span className="triptype">{typeLabel(f)}</span>
                <RuleValue field={f} value={r.v ?? ""} options={options} onChange={(v) => setRule(i, { v })} />
                {(rules.length > 1 || r.v) && (
                  <button type="button" className="tripclear" aria-label={t("Remove rule", "حذف الشرط")} onClick={() => removeRule(i)}>
                    ×
                  </button>
                )}
              </div>
            );
          })}
          <button type="button" className="tripadd" onClick={addRule}>
            ＋ {t("Rule", "شرط")}
          </button>
          <button type="button" className="tripclear" onClick={() => resetFilter(scope)}>
            {t("Clear", "مسح")}
          </button>
        </div>
        <label htmlFor={p + "sort"}>{t("Sort by", "الترتيب حسب")}</label>
        <select id={p + "sort"} value={state.sort} onChange={(e) => change({ sort: e.target.value })}>
          <option value="">{k === "OceanImport" && scope === "open" ? t("Default (nearest ETA)", "الافتراضي (أقرب ETA)") : t("Default (newest first)", "الافتراضي (الأحدث أولاً)")}</option>
          {sortFields.map((x) => (
            <option key={x.key} value={x.key}>
              {label(x)}
            </option>
          ))}
        </select>
        <select id={p + "dir"} aria-label={t("Sort direction", "اتجاه الترتيب")} value={state.dir} disabled={!state.sort} onChange={(e) => change({ dir: e.target.value })}>
          <option value="asc">{t("Ascending ↑", "تصاعدي ↑")}</option>
          <option value="desc">{t("Descending ↓", "تنازلي ↓")}</option>
        </select>
        <span className="espacer" />
        <button className="ebtn" onClick={() => openDialog(<ColumnsDialog scope={scope} />)}>{t("Fields", "الحقول")}</button>
        <button className="ebtn" id={p + "copy"} disabled={!selected} onClick={() => copySelected(app, scope)}>
          {t("Copy selected", "نسخ المحدد")}
          {selected ? " (" + fmtN(selected) + ")" : ""}
        </button>
      </div>
    </div>
  );
}

/** Server-side paging: the API returns one page and the total count. */
export function TablePager({ scope }) {
  const { fmt, tables, filters, setFilter, clearSelection } = useApp();
  const { t, fmtN } = fmt;
  const s = filters[scope];
  const total = tables[scope].totalCount;
  const pages = Math.max(1, Math.ceil(total / s.size));
  const page = Math.min(s.page, pages - 1);
  const p = scope === "closed" ? "c" : "o";
  const go = (n) => {
    setFilter(scope, { page: n });
    clearSelection(scope);
  };
  return (
    <div className="trip-page" id={scope + "Pager"}>
      <span>
        {fmtN(total)} {t("shipments", "شحنة")}
        {tables[scope].loading ? " · " + t("loading…", "جاري التحميل…") : ""}
      </span>
      <span className="toolspacer" />
      <label htmlFor={p + "size"}>{t("Rows", "الصفوف")}</label>
      <select id={p + "size"} value={s.size} onChange={(e) => setFilter(scope, { size: +e.target.value, page: 0 })}>
        {PAGE_SIZES.map((n) => <option key={n}>{n}</option>)}
      </select>
      <button id={p + "prev"} disabled={!page} onClick={() => go(page - 1)}>‹</button>
      <span>{fmtN(page + 1)} / {fmtN(pages)}</span>
      <button id={p + "next"} disabled={page + 1 >= pages} onClick={() => go(page + 1)}>›</button>
    </div>
  );
}
