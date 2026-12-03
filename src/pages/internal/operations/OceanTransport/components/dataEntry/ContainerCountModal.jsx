import { X, AlertTriangle } from 'lucide-react';

export default function ContainerCountModal({
  cntrCountInputRef,
  lang,
  setCntrErrorModal,
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4 animate-in fade-in duration-150">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md border border-slate-100 overflow-hidden flex flex-col animate-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between px-6 pt-6 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
              <AlertTriangle size={20} />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-800">
                {lang === 'ar' ? 'تنبيه: عدد الحاويات إلزامي' : 'Container Count Required'}
              </h3>
              <span className="text-xs text-slate-400 font-medium">
                Containers in this operation
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setCntrErrorModal(false);
              setTimeout(() => cntrCountInputRef.current?.focus(), 50);
            }}
            className="w-8 h-8 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 flex items-center justify-center transition cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-6 space-y-3 text-xs leading-relaxed text-slate-600">
          <p className="font-semibold text-slate-800 text-[13px]">
            {lang === 'ar'
              ? 'لا يمكن إنشاء عملية بعدد حاويات صفر (0).'
              : 'Cannot create an operation with 0 containers.'}
          </p>
          <p>
            {lang === 'ar'
              ? 'تم الاحتفاظ بجميع البيانات التي أدخلتها (العميل، رقم البوليصة/البوكينج، الخط، الميناء، إلخ). يرجى فقط تحديد عدد الحاويات (من 1 إلى 200) ثم الضغط على "Create operation".'
              : 'All your entered details (Client, Booking/BL, Shipping Line, Port, etc.) have been preserved. Please enter the container count (1–200) to proceed.'}
          </p>
        </div>

        <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end">
          <button
            type="button"
            onClick={() => {
              setCntrErrorModal(false);
              setTimeout(() => {
                cntrCountInputRef.current?.focus();
                cntrCountInputRef.current?.select();
              }, 50);
            }}
            className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-sky-600 hover:bg-sky-700 text-white shadow-sm transition cursor-pointer flex items-center gap-1.5"
          >
            <span>{lang === 'ar' ? 'تعديل عدد الحاويات الآن' : 'Set container count now'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
