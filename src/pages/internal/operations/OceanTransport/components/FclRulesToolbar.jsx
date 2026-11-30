import { Plus, RotateCcw, X } from 'lucide-react';
import { CONTAINER_TYPES } from '../constants';
import { newFclRule } from '../fclRules';

// Unified Data Entry filter toolbar (same pattern as Customs Clearance and FTL):
// + Rule (AND / OR / NOT, ×, Clear) and server-side Sort by + direction.
// Lookup columns use a dropdown of values that exist in this tab (GET /api/operations/fcl/filter-options).

// Columns that never filter or sort (UI-only).
const SKIP = new Set(['actions', 'opEntered', 'sel']);
// Status is fixed by the active tab; client names live in another module (dropdown only, no sort).
const NO_RULE = new Set(['status']);
const NO_SORT = new Set(['status', 'client', 'updates']);
const JOINS = ['AND', 'OR', 'NOT'];
const CREATED_BY = { k: 'oper', h: 'Created By', ar: 'المُدخل', t: 'list' };

// column key -> filter-options list ({ id, name } lists send the id).
const FACETS = {
  client: 'clients',
  line: 'lines',
  pod: 'ports',
  pol: 'ports',
  pow: 'ports',
  terminal: 'terminals',
  trucker: 'transporters',
  dest: 'destinations',
  size: 'containerTypes',
  clrType: 'clearanceTypes',
  customs: 'customs',
  oper: 'users',
};

const sizeLabel = (v) => CONTAINER_TYPES.find((t) => t.value === v)?.label || v;

const CONTROL =
  'text-xs rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-slate-700 outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-100';

function RuleValue({ col, value, options, lang, onChange }) {
  const facet = FACETS[col.k];
  if (facet) {
    const list = options?.[facet] || [];
    const items = list.map((o) =>
      typeof o === 'string'
        ? { value: o, label: col.k === 'size' ? sizeLabel(o) : o }
        : { value: String(o.id), label: o.name },
    );
    return (
      <select value={value} onChange={(e) => onChange(e.target.value)} className={CONTROL + ' cursor-pointer min-w-[150px] max-w-[210px]'}>
        <option value="">{options ? (lang === 'ar' ? '— الكل —' : '— any —') : lang === 'ar' ? 'جاري التحميل…' : 'Loading…'}</option>
        {items.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    );
  }

  const type = col.t === 'date' ? 'date' : col.t === 'time' ? 'time' : col.t === 'num' ? 'number' : 'text';
  return (
    <input
      type={type}
      value={value}
      min={type === 'number' ? 0 : undefined}
      maxLength={type === 'text' ? 100 : undefined}
      placeholder={lang === 'ar' ? 'القيمة' : 'Value'}
      onChange={(e) => onChange(e.target.value)}
      className={CONTROL + ' w-[160px]'}
    />
  );
}

export default function FclRulesToolbar({ lang, cols, rules, onRulesChange, options, sortBy, sortDirection, onSortChange, onClear, inline = false }) {
  const ar = lang === 'ar';
  const base = (cols || []).filter((c) => !SKIP.has(c.k));
  const ruleCols = [...base.filter((c) => !NO_RULE.has(c.k)), ...(base.some((c) => c.k === 'oper') ? [] : [CREATED_BY])];
  const sortCols = base.filter((c) => !NO_SORT.has(c.k));
  const list = rules?.length ? rules : [newFclRule(ruleCols[0]?.k)];
  const colLabel = (c) => (ar ? c.ar || c.h : c.h);

  const setRule = (i, patch) => onRulesChange(list.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const addRule = () => onRulesChange([...list, newFclRule(ruleCols[0]?.k)]);
  const removeRule = (i) => onRulesChange(list.length > 1 ? list.filter((_, j) => j !== i) : [newFclRule(list[0].k)]);

  return (
    <div className={inline ? 'flex flex-1 min-w-0 flex-wrap items-center gap-2' : 'flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100'}>
      {list.map((r, i) => {
        const col = ruleCols.find((c) => c.k === r.k) || ruleCols[0];
        return (
          <div key={i} className="inline-flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-2 py-1">
            {i > 0 && (
              <select
                value={r.join || 'AND'}
                onChange={(e) => setRule(i, { join: e.target.value })}
                className="text-[11px] font-bold rounded-lg border border-slate-300 bg-white px-1.5 py-1 text-sky-800 outline-none cursor-pointer"
                aria-label={ar ? 'الربط' : 'Join'}
              >
                {JOINS.map((j) => (
                  <option key={j} value={j}>
                    {j}
                  </option>
                ))}
              </select>
            )}
            <select
              value={col?.k || ''}
              onChange={(e) => setRule(i, { k: e.target.value, v: '' })}
              className={CONTROL + ' cursor-pointer max-w-[170px]'}
              aria-label={ar ? 'العمود' : 'Column'}
            >
              {ruleCols.map((c) => (
                <option key={c.k} value={c.k}>
                  {colLabel(c)}
                </option>
              ))}
            </select>
            {col && <RuleValue col={col} value={r.v ?? ''} options={options} lang={lang} onChange={(v) => setRule(i, { v })} />}
            {(list.length > 1 || r.v) && (
              <button
                type="button"
                onClick={() => removeRule(i)}
                className="p-1 text-slate-400 hover:text-rose-600 rounded-md hover:bg-rose-50 cursor-pointer"
                aria-label={ar ? 'حذف الشرط' : 'Remove rule'}
              >
                <X size={13} />
              </button>
            )}
          </div>
        );
      })}
      <button
        type="button"
        onClick={addRule}
        className="inline-flex items-center gap-1 text-xs font-semibold text-sky-700 px-2.5 py-1.5 rounded-xl border border-sky-200 bg-sky-50 hover:bg-sky-100 cursor-pointer transition"
      >
        <Plus size={13} />
        {ar ? 'شرط' : 'Rule'}
      </button>
      <button
        type="button"
        onClick={onClear}
        className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 px-2.5 py-1.5 rounded-xl border border-transparent hover:border-rose-200 hover:bg-rose-50 cursor-pointer transition"
      >
        <RotateCcw size={12} />
        {ar ? 'مسح' : 'Clear'}
      </button>

      <span className="flex-1" />

      <span className="text-[11px] font-bold text-slate-600">{ar ? 'الترتيب حسب' : 'Sort by'}</span>
      <select
        value={sortBy || ''}
        onChange={(e) => onSortChange(e.target.value, sortDirection || 'asc')}
        className={CONTROL + ' cursor-pointer max-w-[180px]'}
      >
        <option value="">{ar ? 'الافتراضي (الأحدث أولاً)' : 'Default (newest first)'}</option>
        {sortCols.map((c) => (
          <option key={c.k} value={c.k}>
            {colLabel(c)}
          </option>
        ))}
      </select>
      <select
        value={sortDirection || 'asc'}
        disabled={!sortBy}
        onChange={(e) => onSortChange(sortBy, e.target.value)}
        className={CONTROL + ' cursor-pointer disabled:opacity-50'}
        aria-label={ar ? 'اتجاه الترتيب' : 'Sort direction'}
      >
        <option value="asc">{ar ? 'تصاعدي ↑' : 'Ascending ↑'}</option>
        <option value="desc">{ar ? 'تنازلي ↓' : 'Descending ↓'}</option>
      </select>
    </div>
  );
}
