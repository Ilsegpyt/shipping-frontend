import { Search, CheckCircle2, ChevronLeft, RefreshCw, X, RotateCcw, History, Eye } from 'lucide-react';
import { fmtUpdateDateTime } from './dateTimeUtils';

export default function DeliveredOperationsView({
  activeDeliveredOperations,
  canTakeOver,
  clearTabPagesCache,
  counts,
  debouncedSearchTerm,
  fetchServerPage,
  filters,
  handleOpenDeliveredDetails,
  handleTabClick,
  isLoadingDelivered,
  isPageLoading,
  lang,
  onRefreshDelivered,
  openReopenModalForOp,
  openStatusHistoryForOp,
  page,
  searchTerm,
  serverTotalCount,
  serverTotalPages,
  setPage,
  setSearchTerm,
}) {
  return (
        <div className="space-y-4 my-2">
          {/* Top Bar of Delivered Operations */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-white border border-emerald-200/80 shadow-xs">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 shadow-2xs">
                <CheckCircle2 size={20} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-slate-900">
                    {lang === 'ar' ? 'سجل العمليات والشحنات المسلّمة' : 'Delivered Operations Archive'}
                  </h3>
                  <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
                    {searchTerm
                      ? (lang === 'ar'
                        ? `${serverTotalCount} من أصل ${counts?.deliveredCount ?? serverTotalCount} شحنة مسلّمة`
                        : `${serverTotalCount} of ${counts?.deliveredCount ?? serverTotalCount} delivered`)
                      : (lang === 'ar'
                        ? `${serverTotalCount} شحنة مسلّمة`
                        : `${serverTotalCount} delivered`)}
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  {lang === 'ar'
                    ? 'يتم أرشفة جميع العمليات المسلّمة هنا مع توثيق تفاصيل وتاريخ وساعة التسليم بدقة'
                    : 'All delivered operations are securely archived here with details and exact timestamp'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  clearTabPagesCache();
                  fetchServerPage(page, debouncedSearchTerm, filters, 'Delivered');
                  if (onRefreshDelivered) onRefreshDelivered(true);
                }}
                disabled={isPageLoading || isLoadingDelivered}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-xs font-semibold shadow-2xs transition cursor-pointer disabled:opacity-50"
              >
                <RefreshCw size={13} className={isPageLoading || isLoadingDelivered ? 'animate-spin text-emerald-600' : 'text-slate-500'} />
                <span>{lang === 'ar' ? 'تحديث' : 'Refresh'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleTabClick('Import')}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition cursor-pointer shadow-xs"
              >
                <ChevronLeft size={14} />
                <span>{lang === 'ar' ? 'العودة للشحنات النشطة' : 'Back to Active Shipments'}</span>
              </button>
            </div>
          </div>

          {/* Active Search Filter Banner for Delivered */}
          {searchTerm && (
            <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs shadow-2xs">
              <div className="flex items-center gap-2">
                <Search size={14} className="text-amber-600 shrink-0" />
                <span>
                  {lang === 'ar'
                    ? `تصفية البحث نشطة: "${searchTerm}" (إجمالي النتائج: ${serverTotalCount} شحنة مسلّمة)`
                    : `Search filter active: "${searchTerm}" (${serverTotalCount} total delivered)`}
                </span>
              </div>
              <button
                type="button"
                onClick={() => { setSearchTerm(''); setPage(1); }}
                className="px-3 py-1 rounded-xl bg-amber-200/90 hover:bg-amber-300 text-amber-950 font-bold transition cursor-pointer flex items-center gap-1 shrink-0"
              >
                <X size={12} />
                <span>{lang === 'ar' ? 'إلغاء البحث وعرض كل الشحنات المسلّمة' : 'Clear search & show all'}</span>
              </button>
            </div>
          )}

          {/* Delivered Operations Table or Empty State */}
          {isPageLoading && activeDeliveredOperations.length === 0 ? (
            <div className="overflow-x-auto bg-white rounded-2xl border border-slate-200/90 shadow-xs">
              <table className="w-full text-start border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50/90 border-b border-slate-200 text-slate-700 font-bold uppercase tracking-wider text-[11px]">
                    <th className="py-3 px-3 text-start"># / {lang === 'ar' ? 'رقم الشحنة' : 'Shipment No'}</th>
                    <th className="py-3 px-3 text-start">{lang === 'ar' ? 'النوع' : 'Type'}</th>
                    <th className="py-3 px-3 text-start">{lang === 'ar' ? 'البوليصة / البوكينج' : 'BL / Booking'}</th>
                    <th className="py-3 px-3 text-start">{lang === 'ar' ? 'العميل والخط' : 'Client & Line'}</th>
                    <th className="py-3 px-3 text-start">{lang === 'ar' ? 'الحاويات' : 'Containers'}</th>
                    <th className="py-3 px-3 text-start bg-emerald-50/60 text-emerald-950 border-x border-emerald-100">
                      {lang === 'ar' ? 'تم التسليم بواسطة' : 'Delivered By'}
                    </th>
                    <th className="py-3 px-3 text-start bg-emerald-50/60 text-emerald-950">
                      {lang === 'ar' ? 'تاريخ وساعة التسليم' : 'Delivered At'}
                    </th>
                    <th className="py-3 px-3 text-center">{lang === 'ar' ? 'الإجراءات' : 'Actions'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {Array.from({ length: 5 }).map((_, idx) => (
                    <tr key={`del_skel_${idx}`} className="border-b border-slate-100">
                      <td className="py-3 px-3"><div className="h-4 w-16 bg-slate-200/70 rounded-md animate-pulse" /></td>
                      <td className="py-3 px-3"><div className="h-5 w-14 bg-slate-200/70 rounded-full animate-pulse" /></td>
                      <td className="py-3 px-3"><div className="h-4 w-24 bg-slate-200/70 rounded-md animate-pulse" /></td>
                      <td className="py-3 px-3 space-y-1">
                        <div className="h-3.5 w-28 bg-slate-200/70 rounded-md animate-pulse" />
                        <div className="h-3 w-16 bg-slate-100 rounded-md animate-pulse" />
                      </td>
                      <td className="py-3 px-3"><div className="h-4 w-20 bg-slate-200/70 rounded-md animate-pulse" /></td>
                      <td className="py-3 px-3 bg-emerald-50/20 border-x border-emerald-100">
                        <div className="h-6 w-20 bg-emerald-100/60 rounded-xl animate-pulse" />
                      </td>
                      <td className="py-3 px-3 bg-emerald-50/20"><div className="h-4 w-28 bg-slate-200/70 rounded-md animate-pulse" /></td>
                      <td className="py-3 px-3 text-center">
                        <div className="h-7 w-24 bg-slate-200/50 rounded-xl mx-auto animate-pulse" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : activeDeliveredOperations.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-emerald-200 bg-emerald-50/30 p-12 text-center space-y-3">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600">
                <CheckCircle2 size={24} />
              </div>
              <h4 className="text-sm font-bold text-slate-800">
                {lang === 'ar' ? 'لا توجد شحنات مسلّمة مطابقة' : 'No Matching Delivered Shipments'}
              </h4>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                {searchTerm
                  ? (lang === 'ar'
                    ? `لم يتم العثور على أي شحنات مسلّمة تطابق البحث "${searchTerm}".`
                    : `No delivered operations matched search "${searchTerm}".`)
                  : (lang === 'ar'
                    ? 'لم يتم العثور على أي شحنات مسلّمة مسجلة في الأرشيف.'
                    : 'No delivered operations found in the archive.')}
              </p>
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => { setSearchTerm(''); setPage(1); }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs transition cursor-pointer"
                >
                  <X size={12} />
                  <span>{lang === 'ar' ? 'إلغاء البحث وعرض كل الشحنات المسلّمة' : 'Clear search & show all'}</span>
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="overflow-x-auto bg-white rounded-2xl border border-slate-200/90 shadow-xs">
                <table className="w-full text-start border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50/90 border-b border-slate-200 text-slate-700 font-bold uppercase tracking-wider text-[11px]">
                      <th className="py-3 px-3 text-start"># / {lang === 'ar' ? 'رقم الشحنة' : 'Shipment No'}</th>
                      <th className="py-3 px-3 text-start">{lang === 'ar' ? 'النوع' : 'Type'}</th>
                      <th className="py-3 px-3 text-start">{lang === 'ar' ? 'البوليصة / البوكينج' : 'BL / Booking'}</th>
                      <th className="py-3 px-3 text-start">{lang === 'ar' ? 'العميل والخط' : 'Client & Line'}</th>
                      <th className="py-3 px-3 text-start">{lang === 'ar' ? 'الحاويات' : 'Containers'}</th>
                      <th className="py-3 px-3 text-start bg-emerald-50/60 text-emerald-950 border-x border-emerald-100">
                        {lang === 'ar' ? 'تم التسليم بواسطة' : 'Delivered By'}
                      </th>
                      <th className="py-3 px-3 text-start bg-emerald-50/60 text-emerald-950">
                        {lang === 'ar' ? 'تاريخ وساعة التسليم' : 'Delivered At'}
                      </th>
                      <th className="py-3 px-3 text-center">
                        {lang === 'ar' ? 'الإجراءات' : 'Actions'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {activeDeliveredOperations.map((op, idx) => {
                      const isImport = op.operationType === 'Import' || op.operationType === 1;
                      const refNum = isImport ? op.importDetails?.mblNumber : op.exportDetails?.bookingNumber;
                      return (
                        <tr key={op.id || idx} className="hover:bg-emerald-50/20 transition-colors">
                          <td className="py-3 px-3 font-semibold text-slate-800">
                            {op.shipmentNumber || `#${(page - 1) * 20 + idx + 1}`}
                          </td>
                          <td className="py-3 px-3">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${isImport
                                ? 'bg-sky-50 text-sky-700 border border-sky-200'
                                : 'bg-purple-50 text-purple-700 border border-purple-200'
                                }`}
                            >
                              {isImport ? 'Import' : 'Export'}
                            </span>
                          </td>
                          <td className="py-3 px-3 font-medium text-slate-900">
                            {refNum || '—'}
                          </td>
                          <td className="py-3 px-3">
                            <div className="font-semibold text-slate-800">{op.clientName || '—'}</div>
                            <div className="text-[11px] text-slate-500">{op.shippingLineName || '—'}</div>
                          </td>
                          <td className="py-3 px-3">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-semibold text-slate-700">
                                {op.numberOfContainers || (op.containers?.length || 0)} {lang === 'ar' ? 'حاوية' : 'cntrs'}
                              </span>
                              {(op.containers || []).slice(0, 3).map((c, cIdx) => (
                                <span key={cIdx} className="px-1.5 py-0.5 rounded bg-slate-100 text-[10px] text-slate-600 font-mono">
                                  {c.containerNumber || '—'}
                                </span>
                              ))}
                              {(op.containers?.length || 0) > 3 && (
                                <span className="text-[10px] text-slate-400 font-medium">
                                  +{(op.containers?.length || 0) - 3}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-3 bg-emerald-50/30 border-x border-emerald-100">
                            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white border border-emerald-200 text-emerald-800 font-bold shadow-2xs">
                              <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                              <span>{op.deliveredByName || (lang === 'ar' ? 'مستخدم' : 'User')}</span>
                            </div>
                          </td>
                          <td className="py-3 px-3 bg-emerald-50/30 font-medium text-slate-700">
                            <div className="flex flex-col">
                              <span className="font-semibold text-slate-800">
                                {fmtUpdateDateTime(op.deliveredAtUtc)}
                              </span>
                            </div>
                          </td>
                          <td className="py-3 px-3 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleOpenDeliveredDetails(op)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shadow-2xs transition cursor-pointer active:scale-95"
                                title={lang === 'ar' ? 'عرض تفاصيل العملية المسلّمة بالكامل' : 'View Full Operation Details'}
                              >
                                <Eye size={13} className="text-sky-400" />
                                <span>{lang === 'ar' ? 'عرض التفاصيل' : 'Details'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => openStatusHistoryForOp(op)}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 text-xs font-semibold shadow-2xs transition cursor-pointer active:scale-95"
                                title={lang === 'ar' ? 'سجل وتاريخ تغيرات الحالة (Status History)' : 'Status History Timeline'}
                              >
                                <History size={12} className="text-sky-600" />
                                <span>{lang === 'ar' ? 'السجل' : 'History'}</span>
                              </button>
                              {canTakeOver && (
                                <button
                                  type="button"
                                  onClick={() => openReopenModalForOp(op)}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-semibold shadow-2xs transition cursor-pointer active:scale-95"
                                  title={lang === 'ar' ? 'إعادة فتح العملية للتعديل' : 'Reopen Operation'}
                                >
                                  <RotateCcw size={12} className="text-amber-700" />
                                  <span>{lang === 'ar' ? 'إعادة فتح' : 'Reopen'}</span>
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Delivered Pagination Controls */}
              {serverTotalPages > 1 && (
                <div className="flex items-center justify-between px-3 py-2 bg-white rounded-xl border border-slate-200 text-xs">
                  <span className="text-slate-500">
                    {lang === 'ar'
                      ? `الصفحة ${page} من ${serverTotalPages} (${serverTotalCount} شحنة مسلّمة)`
                      : `Page ${page} of ${serverTotalPages} (${serverTotalCount} delivered)`}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed font-medium"
                    >
                      {lang === 'ar' ? 'السابق' : 'Previous'}
                    </button>
                    <span className="px-2 py-1 font-bold text-slate-800">{page}</span>
                    <button
                      type="button"
                      disabled={page >= serverTotalPages}
                      onClick={() => setPage((p) => Math.min(serverTotalPages, p + 1))}
                      className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed font-medium"
                    >
                      {lang === 'ar' ? 'التالي' : 'Next'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
  );
}
