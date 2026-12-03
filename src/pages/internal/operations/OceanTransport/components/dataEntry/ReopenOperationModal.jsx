import { RefreshCw, Unlock, AlertTriangle } from 'lucide-react';

export default function ReopenOperationModal({
  currentUserName,
  handleConfirmReopen,
  isSubmittingReopen,
  lang,
  reopenError,
  reopenReason,
  reopenTarget,
  setReopenModalOpen,
  setReopenReason,
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4 animate-in fade-in duration-150">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md border border-slate-100 overflow-hidden flex flex-col animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between px-6 pt-6 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-amber-50 text-amber-700 flex items-center justify-center">
              <Unlock size={17} />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-800">
                {lang === 'ar' ? 'إعادة فتح العملية المسلّمة' : 'Reopen Delivered Operation'}
              </h3>
              <span className="text-xs text-slate-400 font-medium">
                {reopenTarget.shipmentNumber || reopenTarget.shipRef}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setReopenModalOpen(false)}
            className="w-8 h-8 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center transition cursor-pointer text-base"
          >
            ✕
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-4">
          <div className="p-3.5 bg-amber-50/80 border border-amber-200/70 rounded-2xl text-xs text-amber-900 leading-relaxed space-y-1">
            <div className="flex items-center gap-1.5 font-bold text-amber-950">
              <AlertTriangle size={14} className="text-amber-600" />
              <span>{lang === 'ar' ? 'تسجيل تدقيق أمني (Audit Trail)' : 'Security Audit Notice'}</span>
            </div>
            <p>
              {lang === 'ar'
                ? `سيتم تسجيل عملية فتح هذه الشحنة رسمياً في قاعدة البيانات باسمك (${currentUserName}) وتوثيق السبب ووقت الفتح بدقة.`
                : `This reopen action will be officially audited with your name (${currentUserName}), timestamp, and reason.`}
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              {lang === 'ar' ? 'سبب إعادة فتح الشحنة (إجباري) *' : 'Reason for Reopening (Required) *'}
            </label>
            <textarea
              rows={3}
              value={reopenReason}
              onChange={(e) => setReopenReason(e.target.value)}
              placeholder={
                lang === 'ar'
                  ? 'يرجى كتابة سبب إعادة فتح العملية بوضوح...'
                  : 'Please specify the exact operational reason for reopening...'
              }
              className="w-full rounded-xl border border-slate-300 p-3 text-xs text-slate-800 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-100 placeholder:text-slate-400"
            />
            {reopenError && (
              <p className="text-xs text-rose-600 font-medium mt-1.5">
                {reopenError}
              </p>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50/80 border-t border-slate-100 flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={isSubmittingReopen}
            onClick={() => setReopenModalOpen(false)}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-200 transition cursor-pointer disabled:opacity-50"
          >
            {lang === 'ar' ? 'إلغاء' : 'Cancel'}
          </button>
          <button
            type="button"
            disabled={isSubmittingReopen || !reopenReason.trim()}
            onClick={handleConfirmReopen}
            className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white shadow-sm transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
          >
            {isSubmittingReopen ? (
              <RefreshCw size={13} className="animate-spin" />
            ) : (
              <Unlock size={13} />
            )}
            <span>
              {isSubmittingReopen
                ? (lang === 'ar' ? 'جاري الفتح...' : 'Reopening...')
                : (lang === 'ar' ? 'تأكيد إعادة الفتح' : 'Confirm Reopen')}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
