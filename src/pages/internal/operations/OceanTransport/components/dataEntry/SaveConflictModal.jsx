import { Save, FileSpreadsheet, CheckCircle2, RefreshCw, X, Lock } from 'lucide-react';

export default function SaveConflictModal({
  conflictModal,
  handleCopyConflictData,
  handleDiscardConflictAndRefresh,
  handleRetryLockAndSave,
  isRetryingSave,
  lang,
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 animate-in fade-in duration-150">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg border border-slate-100 overflow-hidden flex flex-col animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between px-6 pt-6 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
              <Lock size={20} />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-800">
                {lang === 'ar' ? 'تعارض في القفل أو انتهاء المهلة' : 'Lock Conflict or Session Timeout'}
              </h3>
              <span className="text-xs text-slate-500 font-medium">
                {conflictModal.shipRef}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={handleDiscardConflictAndRefresh}
            className="text-slate-400 hover:text-slate-600 transition cursor-pointer"
            title={lang === 'ar' ? 'إغلاق وتحديث الشاشة' : 'Close and refresh'}
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-4">
          <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-start gap-2.5">
            <CheckCircle2 size={18} className="text-emerald-600 shrink-0 mt-0.5" />
            <div className="text-xs text-emerald-900">
              <span className="font-bold">{lang === 'ar' ? 'بياناتك محفوظة بأمان:' : 'Your input is safe:'}</span>
              <p className="mt-0.5 text-emerald-800">
                {lang === 'ar'
                  ? 'جميع التعديلات التي قمت بكتابتها تم حفظ نسخة احتياطية منها كمسودة في متصفحك تلقائياً، وما زالت معروضة في شاشتك دون مسح أي حرف.'
                  : 'All edits you typed have been safely backed up as a local draft in your browser and remain intact in your screen.'}
              </p>
            </div>
          </div>

          <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-2xl text-xs text-amber-900">
            <span className="font-bold">{lang === 'ar' ? 'سبب التنبيه:' : 'Reason:'} </span>
            <span>{conflictModal.errMsg || (lang === 'ar' ? 'انتهت مهلة التعديل (10 دقائق) أو قام مستخدم آخر بالقفل.' : 'Session timeout (10 min) or another user has locked the shipment.')}</span>
          </div>

          <p className="text-xs text-slate-600 leading-relaxed">
            {conflictModal.conflictType === 'LOCKED_BY_OTHER' || conflictModal.conflictType === 'MODIFIED_BY_OTHER'
              ? (lang === 'ar'
                ? 'تم حفظ جميع التعديلات التي كتبتها كمسودة احتياطية في متصفحك. يمكنك نسخ بياناتك كجدول إكسل، أو إلغاء التعديل وتحديث الشاشة لرؤية ما تم حفظه:'
                : 'Your input has been safely backed up as a draft. You can copy as Excel table, or discard and refresh to view the latest saved data:')
              : (lang === 'ar'
                ? 'انتهت مهلة التعديل فقط دون أي تغييرات من مستخدم آخر. يمكنك تجديد القفل والحفظ فوراً، أو نسخ بياناتك كجدول إكسل:'
                : 'Session timed out without other changes. You can renew the lock and save now, or copy your changes as Excel table:')}
          </p>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50/90 border-t border-slate-100 flex flex-wrap items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={handleCopyConflictData}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-white text-emerald-800 border border-emerald-300 hover:bg-emerald-50 transition cursor-pointer flex items-center gap-1.5 shadow-2xs"
            title={lang === 'ar' ? 'نسخ كل التعديلات كجدول إكسل جاهز للصق (Ctrl+V)' : 'Copy edited data as Excel-ready table (Ctrl+V)'}
          >
            <FileSpreadsheet size={14} className="text-emerald-600" />
            <span>{lang === 'ar' ? 'نسخ كجدول إكسل' : 'Copy as Excel Table'}</span>
          </button>

          <button
            type="button"
            onClick={handleDiscardConflictAndRefresh}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 transition cursor-pointer"
          >
            {conflictModal.conflictType === 'MODIFIED_BY_OTHER' || conflictModal.conflictType === 'LOCKED_BY_OTHER'
              ? (lang === 'ar' ? 'إلغاء وتحديث لرؤية الجديد' : 'Discard & View Latest')
              : (lang === 'ar' ? 'إلغاء واسترجاع من السيرفر' : 'Discard & Refresh')}
          </button>

          {conflictModal.conflictType !== 'LOCKED_BY_OTHER' && conflictModal.conflictType !== 'MODIFIED_BY_OTHER' && (
            <button
              type="button"
              disabled={isRetryingSave}
              onClick={handleRetryLockAndSave}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-sky-600 hover:bg-sky-700 text-white shadow-sm transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
            >
              {isRetryingSave ? (
                <RefreshCw size={13} className="animate-spin" />
              ) : (
                <Save size={13} />
              )}
              <span>{lang === 'ar' ? 'تجديد القفل وحفظ الآن' : 'Re-acquire & Save Now'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
