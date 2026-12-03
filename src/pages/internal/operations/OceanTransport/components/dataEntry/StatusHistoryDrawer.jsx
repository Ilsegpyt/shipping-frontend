import { Plus, CheckCircle2, RefreshCw, X, Lock, RotateCcw, History, Clock } from 'lucide-react';
import { fmtUpdateDateTime } from './dateTimeUtils';

export default function StatusHistoryDrawer({
  currentUserName,
  isLoadingStatusHistory,
  lang,
  setStatusHistoryOpen,
  statusHistoryList,
  statusHistoryTarget,
}) {
  return (
        <div
          className="fixed inset-0 z-[60] flex justify-end bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-200"
          onClick={() => setStatusHistoryOpen(false)}
        >
          <div
            className="w-full max-w-md h-full bg-white shadow-2xl flex flex-col border-s border-slate-200 animate-in slide-in-from-right duration-250 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drawer Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-gradient-to-r from-slate-50 via-white to-sky-50/30">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-sky-100/70 text-sky-700 border border-sky-200/80 flex items-center justify-center shrink-0 shadow-2xs">
                  <History size={20} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-800">
                    {lang === 'ar' ? 'سجل وتاريخ حالات الشحنة' : 'Operation Status History'}
                  </h3>
                  <p className="text-[11px] text-slate-400 font-medium">
                    {lang === 'ar' ? 'Audit Log & Lifecycle Timeline' : 'Audit Log & Lifecycle Timeline'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setStatusHistoryOpen(false)}
                className="w-8 h-8 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center transition cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {/* Operation Info Card */}
            <div className="px-6 py-3.5 bg-slate-50/80 border-b border-slate-100 flex items-center justify-between gap-3 text-xs">
              <div className="flex flex-col">
                <span className="text-[10.5px] text-slate-400 font-medium">
                  {lang === 'ar' ? 'الشحنة / البوليصة' : 'Shipment / BL'}
                </span>
                <span className="font-bold text-slate-800 tracking-wide text-xs">
                  {statusHistoryTarget.shipRef}
                </span>
              </div>

              {statusHistoryTarget.row?.client && (
                <div className="flex flex-col text-right">
                  <span className="text-[10.5px] text-slate-400 font-medium">
                    {lang === 'ar' ? 'العميل' : 'Client'}
                  </span>
                  <span className="font-bold text-slate-700 text-xs truncate max-w-[150px]">
                    {statusHistoryTarget.row.client}
                  </span>
                </div>
              )}

              <div className="flex flex-col items-end">
                <span className="text-[10.5px] text-slate-400 font-medium mb-0.5">
                  {lang === 'ar' ? 'الحالة الحالية' : 'Current'}
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${statusHistoryTarget.row?.status === 'Delivered'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                    : 'bg-sky-50 text-sky-800 border-sky-300'
                    }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${statusHistoryTarget.row?.status === 'Delivered' ? 'bg-emerald-500' : 'bg-sky-500'
                      }`}
                  ></span>
                  {statusHistoryTarget.row?.status || 'Open'}
                </span>
              </div>
            </div>

            {/* Drawer Body / Timeline */}
            <div className="flex-1 overflow-y-auto px-6 py-5">
              {isLoadingStatusHistory ? (
                <div className="py-20 flex flex-col items-center justify-center gap-3 text-slate-400">
                  <RefreshCw size={24} className="animate-spin text-sky-600" />
                  <span className="text-xs font-medium">
                    {lang === 'ar' ? 'جاري تحميل سجل الحالة...' : 'Loading status history...'}
                  </span>
                </div>
              ) : statusHistoryList.length === 0 ? (
                <div className="py-20 flex flex-col items-center justify-center gap-2 text-slate-400 text-xs text-center">
                  <Clock size={28} className="opacity-40" />
                  <span>{lang === 'ar' ? 'لا يوجد سجلات سابقة مسجلة' : 'No status history records found'}</span>
                </div>
              ) : (
                <div className="relative">
                  {/* Vertical connector line */}
                  <div
                    className="absolute top-4 bottom-4 w-0.5 bg-slate-200"
                    style={{ [lang === 'ar' ? 'right' : 'left']: '19px' }}
                  ></div>

                  <div className="space-y-6">
                    {statusHistoryList.map((item, idx) => {
                      const isDelivered = item.type === 'Delivered' || item.status === 'Delivered';
                      const isReopened = item.type === 'Reopened' || item.reason;
                      const isCreated = item.type === 'Created';

                      return (
                        <div
                          key={item.id || idx}
                          className="relative flex items-start gap-4 animate-in fade-in duration-200"
                        >
                          {/* Timeline Node Badge */}
                          <div
                            className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 z-10 shadow-xs border-2 transition ${isDelivered
                              ? 'bg-emerald-50 border-emerald-500 text-emerald-600'
                              : isReopened
                                ? 'bg-amber-50 border-amber-500 text-amber-600'
                                : 'bg-sky-50 border-sky-500 text-sky-600'
                              }`}
                          >
                            {isDelivered && <CheckCircle2 size={18} />}
                            {isReopened && <RotateCcw size={18} />}
                            {isCreated && <Plus size={18} />}
                            {!isDelivered && !isReopened && !isCreated && <Clock size={18} />}
                          </div>

                          {/* Event Card */}
                          <div className="flex-1 bg-slate-50/70 hover:bg-slate-50 border border-slate-200/80 rounded-2xl p-3.5 shadow-2xs transition">
                            <div className="flex items-center justify-between gap-2 mb-1.5">
                              <span
                                className={`text-xs font-bold ${isDelivered
                                  ? 'text-emerald-800'
                                  : isReopened
                                    ? 'text-amber-800'
                                    : 'text-sky-800'
                                  }`}
                              >
                                {item.title}
                              </span>
                              <span className="text-[10.5px] text-slate-400 font-medium shrink-0">
                                {fmtUpdateDateTime(item.timestamp) || (lang === 'ar' ? 'غير محدد' : 'Unknown')}
                              </span>
                            </div>

                            {/* User who performed the action */}
                            <div className="flex items-center gap-1.5 text-xs text-slate-600 mt-1">
                              <span className="text-slate-400 text-[11px]">
                                {lang === 'ar' ? 'بواسطة:' : 'By:'}
                              </span>
                              <span className="font-semibold text-slate-800 bg-white px-2 py-0.5 rounded-md border border-slate-200/60 shadow-2xs">
                                {(() => {
                                  const rawName = item.userName;
                                  if (!rawName) return currentUserName || (lang === 'ar' ? 'مستخدم النظام' : 'System User');
                                  const isGuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(rawName).trim());
                                  if (isGuid) {
                                    return statusHistoryTarget?.row?._createdByName || statusHistoryTarget?.row?.oper || currentUserName || 'Operations Team';
                                  }
                                  return rawName;
                                })()}
                              </span>
                            </div>

                            {/* Reopen Reason / Note Box */}
                            {item.reason && (
                              <div className="mt-2.5 p-2.5 rounded-xl bg-amber-50/90 border border-amber-200/80 text-[11.5px] text-amber-900 leading-relaxed">
                                <span className="font-bold block text-[11px] text-amber-800 mb-0.5">
                                  {lang === 'ar' ? 'سبب إعادة الفتح:' : 'Reopen Reason:'}
                                </span>
                                <span className="italic">"{item.reason}"</span>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Drawer Footer */}
            <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
              <span className="text-[11px] text-slate-400 flex items-center gap-1">
                <Lock size={12} className="text-slate-400" />
                {lang === 'ar' ? 'سجل غير قابل للتعديل (Audit Log)' : 'Immutable Audit Log'}
              </span>
              <button
                type="button"
                onClick={() => setStatusHistoryOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 shadow-2xs transition cursor-pointer"
              >
                {lang === 'ar' ? 'إغلاق' : 'Close'}
              </button>
            </div>
          </div>
        </div>
  );
}
