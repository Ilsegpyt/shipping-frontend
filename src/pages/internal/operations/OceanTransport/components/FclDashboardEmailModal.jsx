import { useEffect, useRef, useState } from 'react';
import { Mail, RefreshCw, X } from 'lucide-react';
import { emailDashboard, parseRecipients } from '../../../../../utils/dashboardExport';
import { collectFclDashboard } from '../fclDashboardSnapshot';

/** Email the FCL dashboard: To / Subject / Message, PDF attached (ILS_MAIL.compose or ILS_FCL_Dashboard.eml). */
export default function FclDashboardEmailModal({ lang = 'en', dashTab = 'Import', onClose, onDone }) {
  const ar = lang === 'ar';
  const connected = typeof window.ILS_MAIL?.compose === 'function';
  const dirLabel = dashTab === 'Export' ? (ar ? 'الصادر' : 'Export') : ar ? 'الوارد' : 'Import';
  const [to, setTo] = useState('');
  const [subject, setSubject] = useState(ar ? `ILS النقل البحري FCL · ${dirLabel}` : `ILS FCL Ocean Transport · ${dirLabel}`);
  const [body, setBody] = useState(
    ar
      ? 'السادة الزملاء،\n\nمرفق تقرير لوحة تحليلات النقل البحري FCL.\n\nمع التحية،\nILS مصر'
      : 'Dear team,\n\nPlease find the FCL Ocean Transport dashboard report attached.\n\nBest regards,\nILS Egypt',
  );
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const toRef = useRef(null);

  useEffect(() => {
    toRef.current?.focus();
    const onKey = (e) => e.key === 'Escape' && !busy && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  const send = async () => {
    setError('');
    const recipients = parseRecipients(to);
    if (!recipients) return setError(ar ? 'أدخل عناوين بريد كاملة وصحيحة.' : 'Enter complete, valid email addresses.');
    const subj = subject.trim();
    if (!subj || /[\r\n]/.test(subj)) return setError(ar ? 'أدخل موضوعًا صحيحًا.' : 'Enter a valid subject.');
    setBusy(true);
    try {
      const snapshot = await collectFclDashboard({ lang, dashTab });
      const how = await emailDashboard({ snapshot, rtl: ar, to: recipients, subject: subj, body, fileBase: 'ILS_FCL_Dashboard' });
      onDone?.(how);
      onClose();
    } catch (e) {
      setError(e?.message || (ar ? 'تعذر إنشاء الإيميل.' : 'Could not create the email.'));
    } finally {
      setBusy(false);
    }
  };

  const field = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-100';

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/50 p-4" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl" dir={ar ? 'rtl' : 'ltr'} role="dialog" aria-modal="true" aria-label={ar ? 'إرسال اللوحة بالإيميل' : 'Email dashboard'}>
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-800">
            <Mail size={16} className="text-sky-600" />
            {ar ? 'إرسال لوحة التحليلات بالإيميل' : 'Email Dashboard'}
          </h3>
          <button type="button" onClick={onClose} disabled={busy} className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label={ar ? 'إغلاق' : 'Close'}>
            <X size={16} />
          </button>
        </div>
        <div className="space-y-3 px-5 py-4 text-xs">
          <p className="text-slate-500">
            {ar
              ? 'اللوحة الحالية (الاتجاه والفلاتر والمؤشرات والرؤى والرسوم) هتتبعت مرفقة كملف ILS_FCL_Dashboard.pdf.'
              : 'The current dashboard (direction, filters, KPIs, insights and charts) is attached as ILS_FCL_Dashboard.pdf.'}
          </p>
          <label className="block space-y-1">
            <span className="font-semibold text-slate-600">{ar ? 'إلى' : 'To'}</span>
            <input ref={toRef} dir="ltr" className={field} value={to} onChange={(e) => setTo(e.target.value)} placeholder="name@company.com; name2@company.com" />
          </label>
          <label className="block space-y-1">
            <span className="font-semibold text-slate-600">{ar ? 'الموضوع' : 'Subject'}</span>
            <input className={field} maxLength={200} value={subject} onChange={(e) => setSubject(e.target.value)} />
          </label>
          <label className="block space-y-1">
            <span className="font-semibold text-slate-600">{ar ? 'الرسالة' : 'Message'}</span>
            <textarea rows={5} className={field + ' resize-y'} value={body} onChange={(e) => setBody(e.target.value)} />
          </label>
          {error && (
            <p role="alert" className="font-semibold text-rose-700">
              {error}
            </p>
          )}
        </div>
        <div className="flex items-center justify-between gap-3 rounded-b-2xl border-t border-slate-100 bg-slate-50 px-5 py-3">
          <span className="text-[11px] text-slate-500">
            {connected
              ? ar ? 'هيفتح مسودة في بريدك المربوط.' : 'Opens a draft in your connected mailbox.'
              : ar ? 'هينزّل مسودة إيميل (.eml) ومعاها ملف PDF.' : 'Downloads an email draft (.eml) with the PDF attached.'}
          </span>
          <button
            type="button"
            onClick={send}
            disabled={busy}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-slate-800 disabled:opacity-60"
          >
            {busy ? <RefreshCw size={13} className="animate-spin" /> : <Mail size={13} />}
            {busy ? (ar ? 'جاري التجهيز…' : 'Preparing…') : ar ? 'إنشاء الإيميل' : 'Create email'}
          </button>
        </div>
      </div>
    </div>
  );
}
