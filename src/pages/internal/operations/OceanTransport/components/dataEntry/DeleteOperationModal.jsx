import { RefreshCw, AlertTriangle, Trash2 } from 'lucide-react';

export default function DeleteOperationModal({
  currentUserName,
  deleteError,
  deleteTarget,
  handleConfirmDelete,
  isSubmittingDelete,
  lang,
  setDeleteModalOpen,
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4 animate-in fade-in duration-150">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md border border-slate-100 overflow-hidden flex flex-col animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between px-6 pt-6 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
              <Trash2 size={20} />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-800">
                {lang === 'ar' ? 'تأكيد حذف العملية' : 'Confirm Delete Operation'}
              </h3>
              <span className="text-xs text-slate-400 font-medium">
                {deleteTarget.shipNo || deleteTarget.blOrBooking || deleteTarget.shipRef}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setDeleteModalOpen(false)}
            className="w-8 h-8 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center transition cursor-pointer text-base"
          >
            ✕
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-4">
          <div className="p-3.5 bg-rose-50/80 border border-rose-200/70 rounded-2xl text-xs text-rose-900 leading-relaxed space-y-1.5">
            <div className="flex items-center gap-1.5 font-bold text-rose-950">
              <AlertTriangle size={15} className="text-rose-600 shrink-0" />
              <span>{lang === 'ar' ? 'تنبيه نقل إلى سجل المحذوفات' : 'Move to Deleted Archive'}</span>
            </div>
            <p>
              {lang === 'ar'
                ? `هل أنت متأكد من حذف هذه الشحنة؟ سيتم نقلها إلى سجل المحذوفات وتوثيق اسمك (${currentUserName}) وتاريخ وساعة الحذف بدقة.`
                : `Are you sure you want to delete this shipment? It will be moved to the Deleted archive with your name (${currentUserName}) and exact timestamp.`}
            </p>
          </div>

          {/* Target Details Card */}
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2 text-xs">
            <div className="flex justify-between items-center">
              <span className="text-slate-500 font-medium">{lang === 'ar' ? 'العملية / الشحنة:' : 'Shipment / BL:'}</span>
              <span className="font-bold text-slate-800">{deleteTarget.blOrBooking || deleteTarget.shipRef}</span>
            </div>
            {deleteTarget.client && (
              <div className="flex justify-between items-center">
                <span className="text-slate-500 font-medium">{lang === 'ar' ? 'العميل:' : 'Client:'}</span>
                <span className="font-semibold text-slate-700">{deleteTarget.client}</span>
              </div>
            )}
            {deleteTarget.line && (
              <div className="flex justify-between items-center">
                <span className="text-slate-500 font-medium">{lang === 'ar' ? 'الخط الملاحي:' : 'Line:'}</span>
                <span className="font-semibold text-slate-700">{deleteTarget.line}</span>
              </div>
            )}
            <div className="flex justify-between items-center">
              <span className="text-slate-500 font-medium">{lang === 'ar' ? 'عدد الحاويات:' : 'Containers:'}</span>
              <span className="font-bold text-rose-600">{deleteTarget.containersCount} {lang === 'ar' ? 'حاوية' : 'cntrs'}</span>
            </div>
          </div>

          {deleteError && (
            <p className="text-xs text-rose-600 font-medium bg-rose-50 p-2.5 rounded-xl border border-rose-200">
              {deleteError}
            </p>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50/80 border-t border-slate-100 flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={isSubmittingDelete}
            onClick={() => setDeleteModalOpen(false)}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-200 transition cursor-pointer disabled:opacity-50"
          >
            {lang === 'ar' ? 'إلغاء' : 'Cancel'}
          </button>
          <button
            type="button"
            disabled={isSubmittingDelete}
            onClick={handleConfirmDelete}
            className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white shadow-sm transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
          >
            {isSubmittingDelete ? (
              <RefreshCw size={13} className="animate-spin" />
            ) : (
              <Trash2 size={13} />
            )}
            <span>
              {isSubmittingDelete
                ? (lang === 'ar' ? 'جاري الحذف...' : 'Deleting...')
                : (lang === 'ar' ? 'نعم، حذف الشحنة' : 'Yes, Delete Shipment')}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
