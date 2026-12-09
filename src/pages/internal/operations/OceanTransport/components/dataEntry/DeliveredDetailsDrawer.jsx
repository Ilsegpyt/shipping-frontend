import { CheckCircle2, X, Lock, RotateCcw, History } from 'lucide-react';
import { fmtUpdateDateTime } from './dateTimeUtils';

export default function DeliveredDetailsDrawer({
  canTakeOver,
  fmtEnteredDate,
  isLoadingDeliveredDetail,
  lang,
  openReopenModalForOp,
  openStatusHistoryForOp,
  setViewDeliveredDetailOp,
  viewDeliveredDetailOp,
}) {

        const op = viewDeliveredDetailOp;
        const isImport = op.operationType === 'Import' || op.operationType === 1;
        const refNum = isImport ? op.importDetails?.mblNumber : op.exportDetails?.bookingNumber;
        const portName = isImport
          ? (op.importDetails?.podName || op.importDetails?.podCode || '—')
          : (op.exportDetails?.polName || op.exportDetails?.polCode || '—');
        const terminalName = isImport
          ? (op.importDetails?.terminalName ? (op.importDetails?.terminalCode ? `${op.importDetails.terminalName} (${op.importDetails.terminalCode})` : op.importDetails.terminalName) : '—')
          : (op.exportDetails?.terminalName ? (op.exportDetails?.terminalCode ? `${op.exportDetails.terminalName} (${op.exportDetails.terminalCode})` : op.exportDetails.terminalName) : '—');
        const powName = !isImport ? (op.exportDetails?.powName || '—') : null;
        const clearanceType = !isImport ? (op.exportDetails?.clearanceType || '—') : null;
        const customs = !isImport ? (op.exportDetails?.customs || '—') : null;
        const containers = op.containers || [];

        return (
          <div
            className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-200"
            onClick={() => setViewDeliveredDetailOp(null)}
          >
            <div
              className="w-full max-w-3xl h-full bg-white shadow-2xl flex flex-col border-s border-slate-200 animate-in slide-in-from-right duration-250 overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-gradient-to-r from-emerald-50/50 via-white to-slate-50">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 shadow-2xs">
                    <CheckCircle2 size={20} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-slate-800">
                        {lang === 'ar' ? 'التفاصيل الكاملة للعملية المسلّمة' : 'Delivered Operation Full Details'}
                      </h3>
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${isImport
                          ? 'bg-sky-50 text-sky-700 border border-sky-200'
                          : 'bg-purple-50 text-purple-700 border border-purple-200'
                          }`}
                      >
                        {isImport ? 'Import' : 'Export'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 font-medium">
                      {op.shipmentNumber || refNum || op.id}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setViewDeliveredDetailOp(null)}
                  className="w-8 h-8 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center transition cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              {/* Delivery Audit Banner */}
              <div className="px-6 py-3 bg-emerald-50/70 border-b border-emerald-100 flex items-center justify-between gap-3 text-xs flex-wrap">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                  <span className="text-slate-600">
                    {lang === 'ar' ? 'تم التسليم بواسطة:' : 'Delivered By:'}{' '}
                    <strong className="text-emerald-900">{op.deliveredByName || (lang === 'ar' ? 'مستخدم' : 'User')}</strong>
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-slate-500 text-[11px]">
                    <span>{lang === 'ar' ? 'تاريخ وساعة التسليم:' : 'Delivered At:'} </span>
                    <strong className="text-slate-700">{fmtUpdateDateTime(op.deliveredAtUtc)}</strong>
                  </div>
                  <button
                    type="button"
                    onClick={() => openStatusHistoryForOp(op)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white hover:bg-sky-50 text-sky-700 border border-sky-200 text-xs font-semibold shadow-2xs transition cursor-pointer active:scale-95"
                    title={lang === 'ar' ? 'عرض سجل وتاريخ الحالات الزمني' : 'View Status History'}
                  >
                    <History size={12} className="text-sky-600" />
                    <span>{lang === 'ar' ? 'سجل الحالات' : 'Status History'}</span>
                  </button>
                </div>
              </div>

              {/* Body */}
              <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
                {/* 1. Operation Master Details Cards */}
                <div>
                  <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
                    <span className="w-1.5 h-3.5 bg-emerald-600 rounded-full"></span>
                    <span>{lang === 'ar' ? 'بيانات الشحنة والعملية الأساسية' : 'Shipment & Master Info'}</span>
                  </h4>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                      <span className="text-[10px] text-slate-400 block font-medium">
                        {lang === 'ar' ? 'العميل' : 'Client'}
                      </span>
                      <span className="text-xs font-bold text-slate-800 truncate block" title={op.clientName}>
                        {op.clientName || '—'}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                      <span className="text-[10px] text-slate-400 block font-medium">
                        {lang === 'ar' ? 'الخط الملاحي' : 'Shipping Line'}
                      </span>
                      <span className="text-xs font-bold text-slate-800 truncate block" title={op.shippingLineName}>
                        {op.shippingLineName || '—'}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                      <span className="text-[10px] text-slate-400 block font-medium">
                        {lang === 'ar' ? 'البوليصة / البوكينج' : 'BL / Booking'}
                      </span>
                      <span className="text-xs font-bold text-slate-800 truncate block">
                        {refNum || '—'}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                      <span className="text-[10px] text-slate-400 block font-medium">
                        {lang === 'ar' ? 'رقم الشهادة' : 'Certificate No.'}
                      </span>
                      <span className="text-xs font-bold text-slate-800 truncate block">
                        {op.certificateNumber || '—'}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                      <span className="text-[10px] text-slate-400 block font-medium">
                        {lang === 'ar' ? (isImport ? 'ميناء الوصول (POD)' : 'ميناء الشحن (POL)') : 'Port'}
                      </span>
                      <span className="text-xs font-bold text-slate-800 truncate block">
                        {portName}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                      <span className="text-[10px] text-slate-400 block font-medium">
                        {lang === 'ar' ? 'المحطة (Terminal)' : 'Terminal'}
                      </span>
                      <span className="text-xs font-bold text-slate-800 truncate block" title={terminalName}>
                        {terminalName}
                      </span>
                    </div>

                    {!isImport && (
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                        <span className="text-[10px] text-slate-400 block font-medium">
                          {lang === 'ar' ? 'ميناء العبور (POW)' : 'POW'}
                        </span>
                        <span className="text-xs font-bold text-slate-800 truncate block">
                          {powName}
                        </span>
                      </div>
                    )}

                    {!isImport && (
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                        <span className="text-[10px] text-slate-400 block font-medium">
                          {lang === 'ar' ? 'نوع التخليص' : 'Clearance Type'}
                        </span>
                        <span className="text-xs font-bold text-slate-800 truncate block">
                          {clearanceType}
                        </span>
                      </div>
                    )}

                    {!isImport && customs && (
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                        <span className="text-[10px] text-slate-400 block font-medium">
                          {lang === 'ar' ? 'الجمارك' : 'Customs'}
                        </span>
                        <span className="text-xs font-bold text-slate-800 truncate block">
                          {customs}
                        </span>
                      </div>
                    )}

                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                      <span className="text-[10px] text-slate-400 block font-medium">
                        {lang === 'ar' ? 'تاريخ استلام الفواتير' : 'Invoices Rcv'}
                      </span>
                      <span className="text-xs font-semibold text-slate-700 block">
                        {op.invoicesReceivedDate ? String(op.invoicesReceivedDate).slice(0, 10) : '—'}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                      <span className="text-[10px] text-slate-400 block font-medium">
                        {lang === 'ar' ? 'المنشئ وتاريخ الإنشاء' : 'Created By & At'}
                      </span>
                      <span className="text-xs font-semibold text-slate-700 block truncate" title={`${op.createdByName || ''} - ${fmtEnteredDate(op.createdAtUtc)}`}>
                        {op.createdByName || '—'} · {fmtEnteredDate(op.createdAtUtc)}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                      <span className="text-[10px] text-slate-400 block font-medium">
                        {lang === 'ar' ? 'الحالة' : 'Status'}
                      </span>
                      <span className="text-xs font-bold text-emerald-700 block">
                        Delivered
                      </span>
                    </div>
                  </div>
                </div>

                {/* 2. Containers Table */}
                {isLoadingDeliveredDetail ? (
                  <div className="space-y-3">
                    <div className="h-4 w-44 bg-slate-200/70 rounded-md animate-pulse mb-2" />
                    <div className="rounded-2xl border border-slate-200 overflow-hidden divide-y divide-slate-100 bg-white shadow-2xs">
                      {Array.from({ length: 3 }).map((_, idx) => (
                        <div key={`cntr_deliv_skel_${idx}`} className="p-3.5 flex items-center justify-between gap-4">
                          <div className="space-y-1.5 flex-1">
                            <div className="h-4 w-32 bg-slate-200/70 rounded animate-pulse" />
                            <div className="h-3 w-48 bg-slate-100 rounded animate-pulse" />
                          </div>
                          <div className="h-5 w-20 bg-slate-100 rounded-full animate-pulse" />
                          <div className="h-4 w-28 bg-slate-200/60 rounded animate-pulse" />
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <>
                    <div>
                      <div className="flex items-center justify-between mb-2.5">
                        <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                          <span className="w-1.5 h-3.5 bg-emerald-600 rounded-full"></span>
                          <span>{lang === 'ar' ? `تفاصيل الحاويات ورحلات النقل (${containers.length})` : `Containers & Trips (${containers.length})`}</span>
                        </h4>
                      </div>

                      {containers.length === 0 ? (
                        <div className="p-6 rounded-2xl bg-slate-50 text-center text-xs text-slate-400">
                          {lang === 'ar' ? 'لا توجد حاويات مسجلة في هذه العملية' : 'No containers recorded in this operation'}
                        </div>
                      ) : (
                        <div className="overflow-x-auto rounded-2xl border border-slate-200/90 shadow-2xs">
                          <table className="w-full text-xs text-start border-collapse">
                            <thead>
                              <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold text-[11px]">
                                <th className="py-2.5 px-3 text-start">#</th>
                                <th className="py-2.5 px-3 text-start">{lang === 'ar' ? 'رقم الحاوية والنوع' : 'Container & Type'}</th>
                                <th className="py-2.5 px-3 text-start">{lang === 'ar' ? 'مكان التحميل / التعتيق' : 'Destination'}</th>
                                <th className="py-2.5 px-3 text-start">{lang === 'ar' ? 'مقاول النقل' : 'Transporter'}</th>
                                <th className="py-2.5 px-3 text-start">{lang === 'ar' ? 'السيارة والسائق' : 'Car & Driver'}</th>
                                <th className="py-2.5 px-3 text-start">{lang === 'ar' ? 'تاريخ الوصول' : 'Actual Arrival'}</th>
                                <th className="py-2.5 px-3 text-start">{lang === 'ar' ? 'الخروج من بوابة العميل' : 'Gate Out'}</th>
                                <th className="py-2.5 px-3 text-start">{lang === 'ar' ? 'المستندات الناقصة' : 'Missing Docs'}</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {containers.map((c, cIdx) => (
                                <tr key={c.id || cIdx} className="hover:bg-slate-50/60 transition-colors">
                                  <td className="py-2.5 px-3 font-semibold text-slate-500">
                                    {c.ordinal || cIdx + 1}
                                  </td>
                                  <td className="py-2.5 px-3">
                                    <div className="font-bold text-slate-900 font-mono">
                                      {c.containerNumber || '—'}
                                    </div>
                                    <div className="text-[10px] text-slate-500">
                                      {c.containerType || '—'}
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-3 font-medium text-slate-700">
                                    {c.destination || '—'}
                                  </td>
                                  <td className="py-2.5 px-3 font-medium text-slate-700">
                                    {c.transporterName || '—'}
                                  </td>
                                  <td className="py-2.5 px-3">
                                    <div className="font-semibold text-slate-800">
                                      {c.vehicleCarNumber || '—'}
                                    </div>
                                    <div className="text-[10.5px] text-slate-500">
                                      {c.driverName || '—'} {c.driverMobileNumber ? `(${c.driverMobileNumber})` : ''}
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-3 text-slate-600 text-[11px]">
                                    {c.actualArrivalDate ? `${String(c.actualArrivalDate).slice(0, 10)} ${c.actualArrivalTime || ''}` : '—'}
                                  </td>
                                  <td className="py-2.5 px-3 text-slate-600 text-[11px]">
                                    {c.gateOutDate ? `${String(c.gateOutDate).slice(0, 10)} ${c.gateOutTime || ''}` : '—'}
                                  </td>
                                  <td className="py-2.5 px-3 text-slate-600 text-[11px]">
                                    {c.missingDocs ? (
                                      <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 font-semibold text-[10.5px]">
                                        {c.missingDocs}
                                      </span>
                                    ) : '—'}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>

                    {/* 3. Container Updates Section if any container has updates */}
                    {containers.some((c) => c.updates && c.updates.length > 0) && (
                      <div>
                        <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
                          <span className="w-1.5 h-3.5 bg-emerald-600 rounded-full"></span>
                          <span>{lang === 'ar' ? 'سجل تحديثات الحاويات (Container Updates)' : 'Container Updates Log'}</span>
                        </h4>
                        <div className="space-y-2">
                          {containers.flatMap((c) =>
                            (c.updates || []).map((u, uIdx) => (
                              <div key={u.id || `${c.id}_${uIdx}`} className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-xs flex items-start justify-between gap-3">
                                <div>
                                  <div className="flex items-center gap-2 mb-1">
                                    <span className="font-mono font-bold text-slate-800">{c.containerNumber}</span>
                                    <span className="text-[10.5px] text-slate-400">· {fmtUpdateDateTime(u.createdAtUtc)}</span>
                                  </div>
                                  <p className="text-slate-700 leading-relaxed">{u.details}</p>
                                </div>
                                <span className="text-[10.5px] font-semibold text-slate-500 bg-white px-2 py-0.5 rounded border border-slate-200 shrink-0">
                                  {u.createdByName || 'User'}
                                </span>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Footer */}
              <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
                <span className="text-[11px] text-slate-400 flex items-center gap-1">
                  <Lock size={12} className="text-slate-400" />
                  {lang === 'ar' ? 'أرشيف العمليات المسلّمة (Delivered Archive)' : 'Delivered Archive'}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openStatusHistoryForOp(op)}
                    className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-sky-50 hover:bg-sky-100 text-sky-900 border border-sky-200 shadow-2xs transition cursor-pointer flex items-center gap-1.5"
                  >
                    <History size={12} className="text-sky-700" />
                    <span>{lang === 'ar' ? 'سجل وتاريخ الحالات' : 'Status History'}</span>
                  </button>
                  {canTakeOver && (
                    <button
                      type="button"
                      onClick={() => {
                        const targetOp = op;
                        setViewDeliveredDetailOp(null);
                        openReopenModalForOp(targetOp);
                      }}
                      className="px-4 py-2 rounded-xl text-xs font-semibold bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 shadow-2xs transition cursor-pointer flex items-center gap-1.5"
                    >
                      <RotateCcw size={12} className="text-amber-700" />
                      <span>{lang === 'ar' ? 'إعادة فتح الشحنة' : 'Reopen Operation'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setViewDeliveredDetailOp(null)}
                    className="px-5 py-2 rounded-xl text-xs font-semibold bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 shadow-2xs transition cursor-pointer"
                  >
                    {lang === 'ar' ? 'إغلاق' : 'Close'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
}
