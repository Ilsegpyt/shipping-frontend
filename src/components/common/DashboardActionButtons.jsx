import { FileDown, Globe, Mail } from 'lucide-react';

/**
 * Unified top-right dashboard action buttons (Save PDF, Email, Language toggle)
 * shared identically across FCL, FTL, and Customs Clearance dashboards.
 */
export default function DashboardActionButtons({
  lang = 'en',
  disabled = false,
  savingPdf = false,
  onSavePdf,
  onEmail,
  onToggleLang,
}) {
  const ar = lang === 'ar';
  const btn =
    'inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-60 cursor-pointer';

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" disabled={disabled || savingPdf} onClick={onSavePdf} className={btn}>
        <FileDown size={15} className="text-rose-600" />
        <span>
          {savingPdf ? (ar ? 'جاري إنشاء PDF…' : 'Creating PDF…') : ar ? 'حفظ PDF' : 'Save PDF'}
        </span>
      </button>

      <button type="button" disabled={disabled} onClick={onEmail} className={btn}>
        <Mail size={15} className="text-sky-600" />
        <span>{ar ? 'إيميل' : 'Email'}</span>
      </button>

      <button
        type="button"
        onClick={onToggleLang}
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 cursor-pointer"
      >
        <Globe size={15} />
        <span>{ar ? 'EN' : 'عربي'}</span>
      </button>
    </div>
  );
}
