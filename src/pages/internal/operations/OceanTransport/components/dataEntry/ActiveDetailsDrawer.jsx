import { FileSpreadsheet, Mail, RefreshCw, X, Lock, AlertTriangle, History, Eye, Copy, Check } from 'lucide-react';
import { fmtDay, fmtTime12 } from '../../tptEngine';
import { fmtUpdateDateTime } from './dateTimeUtils';

export default function ActiveDetailsDrawer({
  activeDetailDrawer,
  activeExportRows,
  activeImportRows,
  canExportExcel,
  closeActiveDetailDrawer,
  copyShipmentRowsToClipboard,
  currentDir,
  currentUserName,
  drawerCntrBtnRefs,
  drawerCopied,
  drawerCopyTimerRef,
  drawerFocusTarget,
  drawerUpdateInputRef,
  drawerUpdateText,
  drawerUpdatesSectionRef,
  fmtEnteredDate,
  handleDrawerAddUpdate,
  isServerSide,
  isSubmittingDrawerUpdate,
  lang,
  onEmailIt,
  onExportExcel,
  openStatusHistoryModal,
  serverPageRows,
  setActiveDetailDrawer,
  setDrawerCopied,
  setDrawerUpdateText,
}) {

        const drawerDir = activeDetailDrawer.dir || currentDir;
        const sourceList = isServerSide
          ? serverPageRows
          : drawerDir === 'Export'
            ? activeExportRows
            : activeImportRows;
        const liveShipRows = sourceList.filter((r) => r._ref === activeDetailDrawer.shipRef);
        const shipRows = liveShipRows.length > 0 ? liveShipRows : activeDetailDrawer.rowsSnapshot || [];
        if (shipRows.length === 0) return null;

        const firstRow = shipRows[0];
        const isImport = drawerDir === 'Import' || firstRow.operationType === 'Import';
        const refNum = isImport ? firstRow.bl : (firstRow.booking || firstRow.bl);
        const portName = isImport ? (firstRow.pod || '—') : (firstRow.pol || '—');
        const terminalName = firstRow.terminal ? (firstRow.terminalCode ? `${firstRow.terminal} (${firstRow.terminalCode})` : firstRow.terminal) : '—';
        const podExportName = !isImport ? (firstRow.pod || '—') : null;
        const powName = !isImport ? (firstRow.pow || '—') : null;
        const clearanceType = !isImport ? (firstRow.clrType || '—') : null;
        const customs = !isImport ? (firstRow.customs || '—') : null;

        const selectedRow = activeDetailDrawer.selectedRowId
          ? shipRows.find((r) => r._rowId === activeDetailDrawer.selectedRowId) || null
          : null;
        const pairedPartner = selectedRow?._pairId
          ? shipRows.find(
              (r) =>
                r._pairId === selectedRow._pairId &&
                r._rowId !== selectedRow._rowId &&
                r._containerId !== selectedRow._containerId
            )
          : null;

        const isManualUpdate = (up) =>
          !up?.details ||
          (!up.details.startsWith('Export container updated') &&
            !up.details.startsWith('Import container updated'));

        // Show manual updates for the selected container (or all containers in this shipment if none selected yet)
        const visibleUpdates = selectedRow
          ? (selectedRow.updates || [])
              .filter(isManualUpdate)
              .map((u) => ({
                ...u,
                _cntrLabel: selectedRow.cntr || `#${selectedRow._ordinal || 1}`,
              }))
          : shipRows
              .flatMap((rowItem, idx) =>
                (rowItem.updates || [])
                  .filter(isManualUpdate)
                  .map((u) => ({
                    ...u,
                    _cntrLabel: rowItem.cntr || `#${rowItem._ordinal || idx + 1}`,
                  }))
              )
              .sort((a, b) => new Date(b.createdAtUtc || 0) - new Date(a.createdAtUtc || 0));

        const selectDrawerContainer = (rowId) => {
          setActiveDetailDrawer((prev) => (prev ? { ...prev, selectedRowId: rowId } : prev));
        };

        return (
          <div
            className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-200"
            onClick={closeActiveDetailDrawer}
          >
            <div
              className="w-full max-w-3xl h-full bg-white shadow-2xl flex flex-col border-s border-slate-200 animate-in slide-in-from-right duration-250 overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-gradient-to-r from-sky-50/70 via-white to-slate-50">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-sky-100 text-sky-700 flex items-center justify-center shrink-0 shadow-2xs">
                    <Eye size={20} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm font-bold text-slate-800">
                        {lang === 'ar' ? 'تفاصيل العملية الكاملة' : 'Operation Full Details'}
                      </h3>
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          isImport
                            ? 'bg-sky-50 text-sky-700 border border-sky-200'
                            : 'bg-purple-50 text-purple-700 border border-purple-200'
                        }`}
                      >
                        {isImport ? 'Import' : 'Export'}
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                        <Lock size={10} />
                        {lang === 'ar' ? 'البيانات للقراءة فقط' : 'Read-Only Info'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 font-medium mt-0.5">
                      {firstRow.shipNo || refNum || firstRow._ref} · {firstRow._ref}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={closeActiveDetailDrawer}
                  className="w-8 h-8 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center transition cursor-pointer"
                  title={lang === 'ar' ? 'إغلاق' : 'Close'}
                >
                  <X size={16} />
                </button>
              </div>

              {/* Operation Summary Banner */}
              <div className="px-6 py-3 bg-sky-50/70 border-b border-sky-100 flex items-center justify-between gap-3 text-xs flex-wrap">
                <div className="flex items-center gap-3 flex-wrap">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-sky-500 animate-pulse"></span>
                    <span className="text-slate-600">
                      {lang === 'ar' ? 'أنشئت بواسطة:' : 'Created By:'}{' '}
                      <strong className="text-sky-950">{firstRow.oper || firstRow._createdByName || '—'}</strong>
                    </span>
                  </div>
                  <div className="text-slate-500 text-[11px]">
                    <span>{lang === 'ar' ? 'تاريخ الإنشاء:' : 'Created At:'} </span>
                    <strong className="text-slate-700">{fmtEnteredDate(firstRow._createdAtUtc) || '—'}</strong>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await copyShipmentRowsToClipboard(shipRows, activeDetailDrawer.shipRef, drawerDir);
                      if (ok) {
                        setDrawerCopied(true);
                        if (drawerCopyTimerRef.current) clearTimeout(drawerCopyTimerRef.current);
                        drawerCopyTimerRef.current = setTimeout(() => setDrawerCopied(false), 2200);
                      }
                    }}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-xs font-semibold shadow-2xs transition cursor-pointer active:scale-95 ${
                      drawerCopied
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                        : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                    title={lang === 'ar' ? 'نسخ بيانات العملية بالهيدرز (جاهزة لـ Excel / Outlook)' : 'Copy operation rows with headers'}
                  >
                    {drawerCopied ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} className="text-slate-500" />}
                    <span>{drawerCopied ? (lang === 'ar' ? 'تم النسخ' : 'Copied') : (lang === 'ar' ? 'نسخ' : 'Copy')}</span>
                  </button>
                  {onEmailIt && (
                    <button
                      type="button"
                      onClick={() => onEmailIt([activeDetailDrawer.shipRef], shipRows)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white hover:bg-sky-50 text-sky-700 border border-sky-200 text-xs font-semibold shadow-2xs transition cursor-pointer active:scale-95"
                      title={lang === 'ar' ? 'إرسال العملية بالإيميل' : 'Email this operation'}
                    >
                      <Mail size={12} className="text-sky-600" />
                      <span>{lang === 'ar' ? 'إيميل' : 'Email it'}</span>
                    </button>
                  )}
                  {canExportExcel && onExportExcel && (
                    <button
                      type="button"
                      onClick={() => onExportExcel([activeDetailDrawer.shipRef], shipRows)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white hover:bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold shadow-2xs transition cursor-pointer active:scale-95"
                      title={lang === 'ar' ? 'حفظ العملية كملف Excel' : 'Save this operation as Excel'}
                    >
                      <FileSpreadsheet size={12} className="text-emerald-600" />
                      <span>{lang === 'ar' ? 'إكسيل' : 'Save as Excel'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openStatusHistoryModal(activeDetailDrawer.shipRef, shipRows)}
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
                {/* 1. Shipment & Master Info (Read-Only) */}
                <div>
                  <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
                    <span className="w-1.5 h-3.5 bg-sky-600 rounded-full"></span>
                    <span>{lang === 'ar' ? 'بيانات الشحنة والعملية الأساسية' : 'Shipment & Master Info'}</span>
                  </h4>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                      <span className="text-[10px] text-slate-400 block font-medium">
                        {lang === 'ar' ? 'العميل' : 'Client'}
                      </span>
                      <span className="text-xs font-bold text-slate-800 truncate block" title={firstRow.client}>
                        {firstRow.client || '—'}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                      <span className="text-[10px] text-slate-400 block font-medium">
                        {lang === 'ar' ? 'الخط الملاحي' : 'Shipping Line'}
                      </span>
                      <span className="text-xs font-bold text-slate-800 truncate block" title={firstRow.line}>
                        {firstRow.line || '—'}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                      <span className="text-[10px] text-slate-400 block font-medium">
                        {lang === 'ar' ? 'البوليصة / البوكينج' : 'BL / Booking'}
                      </span>
                      <span className="text-xs font-bold text-slate-800 truncate block" title={refNum}>
                        {refNum || '—'}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                      <span className="text-[10px] text-slate-400 block font-medium">
                        {lang === 'ar' ? 'رقم الشهادة' : 'Certificate No.'}
                      </span>
                      <span className="text-xs font-bold text-slate-800 truncate block">
                        {firstRow.cert || '—'}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                      <span className="text-[10px] text-slate-400 block font-medium">
                        {lang === 'ar' ? (isImport ? 'ميناء الوصول (POD)' : 'ميناء الشحن (POL)') : (isImport ? 'POD' : 'POL')}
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
                          {lang === 'ar' ? 'ميناء الوصول (POD)' : 'POD'}
                        </span>
                        <span className="text-xs font-bold text-slate-800 truncate block">
                          {podExportName}
                        </span>
                      </div>
                    )}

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

                    {!isImport && customs && customs !== '—' && (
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
                        {firstRow.invRcv ? fmtDay(firstRow.invRcv) : '—'}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                      <span className="text-[10px] text-slate-400 block font-medium">
                        {lang === 'ar' ? 'عدد الحاويات' : 'CNTR Volume'}
                      </span>
                      <span className="text-xs font-bold text-slate-800 block">
                        {firstRow.vol || shipRows.length}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                      <span className="text-[10px] text-slate-400 block font-medium">
                        {lang === 'ar' ? 'الحالة' : 'Status'}
                      </span>
                      <span className="text-xs font-bold text-sky-700 block">
                        {firstRow.status || 'Open'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 2. Containers & Trips Table (Read-Only, click row to select container for update) */}
                <div>
                  <div className="flex items-center justify-between mb-2.5">
                    <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                      <span className="w-1.5 h-3.5 bg-sky-600 rounded-full"></span>
                      <span>
                        {lang === 'ar'
                          ? `تفاصيل الحاويات ورحلات النقل (${shipRows.length})`
                          : `Containers & Trips (${shipRows.length})`}
                      </span>
                    </h4>
                    {shipRows.length > 1 && (
                      <span className="text-[11px] text-slate-500 font-medium">
                        {lang === 'ar' ? 'اضغط على أي حاوية لتحديدها لإضافة تحديث' : 'Click any container row to select it for update'}
                      </span>
                    )}
                  </div>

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
                        {shipRows.map((cRow, cIdx) => {
                          const isSelectedCntr = selectedRow?._rowId === cRow._rowId;
                          return (
                            <tr
                              key={cRow._rowId || cIdx}
                              onClick={() => selectDrawerContainer(cRow._rowId)}
                              className={`cursor-pointer transition-colors ${
                                isSelectedCntr
                                  ? 'bg-sky-50/90 ring-1 ring-inset ring-sky-300'
                                  : 'hover:bg-slate-50/80'
                              }`}
                            >
                              <td className="py-2.5 px-3 font-semibold text-slate-500">
                                <div className="flex items-center gap-1.5">
                                  {isSelectedCntr && <span className="w-2 h-2 rounded-full bg-sky-600 shrink-0" />}
                                  <span>{cRow._ordinal || cIdx + 1}</span>
                                </div>
                              </td>
                              <td className="py-2.5 px-3">
                                <div className="font-bold text-slate-900 font-mono">
                                  {cRow.cntr || '—'}
                                </div>
                                <div className="text-[10px] text-slate-500">
                                  {cRow.size || '—'}
                                </div>
                              </td>
                              <td className="py-2.5 px-3 font-medium text-slate-700">
                                {cRow.dest || '—'}
                              </td>
                              <td className="py-2.5 px-3 font-medium text-slate-700">
                                {cRow.trucker || '—'}
                              </td>
                              <td className="py-2.5 px-3">
                                <div className="font-semibold text-slate-800">
                                  {cRow.car || '—'}
                                </div>
                                <div className="text-[10.5px] text-slate-500">
                                  {cRow.driver || '—'} {cRow.mob ? `(${cRow.mob})` : ''}
                                </div>
                              </td>
                              <td className="py-2.5 px-3 text-slate-600 text-[11px]">
                                {cRow.arrDate ? `${fmtDay(cRow.arrDate)} ${cRow.arrTime ? fmtTime12(cRow.arrTime) : ''}` : '—'}
                              </td>
                              <td className="py-2.5 px-3 text-slate-600 text-[11px]">
                                {cRow.gateOut ? `${fmtDay(cRow.gateOut)} ${cRow.gateOutT ? fmtTime12(cRow.gateOutT) : ''}` : '—'}
                              </td>
                              <td className="py-2.5 px-3 text-slate-600 text-[11px]">
                                {cRow.missDoc ? (
                                  <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 font-semibold text-[10.5px]">
                                    {cRow.missDoc}
                                  </span>
                                ) : '—'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* 3. Editable Latest Update + Container Updates Log */}
                <div
                  ref={drawerUpdatesSectionRef}
                  className={`rounded-2xl border bg-gradient-to-b from-sky-50/50 to-white p-4 space-y-3.5 transition-all duration-300 ${
                    drawerFocusTarget === 'input'
                      ? 'border-sky-400 ring-4 ring-sky-200/80 shadow-md'
                      : drawerFocusTarget === 'selector'
                        ? 'border-amber-400 ring-4 ring-amber-200/80 shadow-md'
                        : 'border-sky-200 shadow-xs'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                      <span className="w-1.5 h-3.5 bg-cyan-600 rounded-full"></span>
                      <span>{lang === 'ar' ? 'أحدث التحديثات (Latest Update - قابل للتعديل)' : 'Latest Update (Editable)'}</span>
                    </h4>
                    {selectedRow && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-sky-100 text-sky-900 border border-sky-200 text-[11px] font-bold font-mono">
                        <span>{selectedRow.cntr || `#${selectedRow._ordinal || 1}`}</span>
                        {pairedPartner && (
                          <span className="text-sky-700 font-sans font-semibold">
                            + {pairedPartner.cntr || `#${pairedPartner._ordinal || ''}`} (Paired)
                          </span>
                        )}
                      </span>
                    )}
                  </div>

                  {/* Container Selector Pills when shipment has multiple containers (Method B: require explicit single-container choice) */}
                  {shipRows.length > 1 && (
                    <div
                      className={`space-y-2 rounded-xl transition-all duration-300 ${
                        !selectedRow
                          ? `p-3 border ${
                              drawerFocusTarget === 'selector'
                                ? 'bg-amber-50/90 border-amber-400 ring-2 ring-amber-300'
                                : 'bg-amber-50/50 border-amber-200'
                            }`
                          : ''
                      }`}
                    >
                      <div className="text-[11px] font-bold text-slate-700">
                        {selectedRow
                          ? (lang === 'ar' ? 'الحاوية المحددة للتحديث:' : 'Selected container for update:')
                          : (lang === 'ar' ? 'اختر حاوية واحدة أولاً لكتابة التحديث:' : 'Select one container first to write an update:')}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {shipRows.map((cRow, idx) => {
                          const isSelectedCntr = selectedRow?._rowId === cRow._rowId;
                          const label = cRow.cntr || `${lang === 'ar' ? 'حاوية' : 'Container'} #${cRow._ordinal || idx + 1}`;
                          return (
                            <button
                              key={cRow._rowId || idx}
                              ref={(el) => {
                                drawerCntrBtnRefs.current[idx] = el;
                              }}
                              type="button"
                              onClick={() => selectDrawerContainer(cRow._rowId)}
                              onKeyDown={(e) => {
                                const isRtl = lang === 'ar';
                                if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                                  e.preventDefault();
                                  const step = (e.key === 'ArrowRight') ? (isRtl ? -1 : 1) : (isRtl ? 1 : -1);
                                  const nextIdx = (idx + step + shipRows.length) % shipRows.length;
                                  drawerCntrBtnRefs.current[nextIdx]?.focus();
                                }
                              }}
                              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer flex items-center gap-1.5 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:ring-offset-1 ${
                                isSelectedCntr
                                  ? 'bg-[#0f4c81] text-white border-[#0f4c81] shadow-xs'
                                  : 'bg-white text-slate-700 border-slate-300 hover:border-sky-400 hover:bg-sky-50'
                              }`}
                            >
                              <span className="font-mono">{label}</span>
                              {cRow.size && (
                                <span className={`text-[10px] font-medium ${isSelectedCntr ? 'text-sky-100' : 'text-slate-400'}`}>
                                  ({cRow.size})
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Warning prompt if multi-container shipment opened from shipment-level cell */}
                  {!selectedRow && shipRows.length > 1 && (
                    <div className="px-3.5 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold flex items-center gap-2">
                      <AlertTriangle size={15} className="text-amber-600 shrink-0" />
                      <span>
                        {lang === 'ar'
                          ? 'هذه الشحنة تحتوي على أكثر من حاوية — اختر رقم الحاوية المطلوبة أعلاه لتفعيل خانة كتابة التحديث.'
                          : 'This shipment has multiple containers — please select the target container above to enable the update input.'}
                      </span>
                    </div>
                  )}

                  {/* Add Update Input Form */}
                  <div>
                    <div className="flex items-center gap-2">
                      <input
                        ref={drawerUpdateInputRef}
                        type="text"
                        disabled={!selectedRow || isSubmittingDrawerUpdate}
                        placeholder={
                          !selectedRow
                            ? (lang === 'ar' ? 'اختر الحاوية أولاً لإضافة التحديث...' : 'Select a container first...')
                            : (lang === 'ar' ? 'اكتب التحديث واضغط Enter...' : 'Type the update and press Enter...')
                        }
                        value={drawerUpdateText}
                        onChange={(e) => setDrawerUpdateText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleDrawerAddUpdate();
                          }
                        }}
                        className={`flex-1 rounded-xl border bg-white px-4 py-2.5 text-sm text-slate-800 outline-none focus:border-sky-500 focus:ring-4 focus:ring-sky-200/80 placeholder:text-slate-400 disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed transition-all ${
                          drawerFocusTarget === 'input' ? 'border-sky-500 ring-4 ring-sky-200/80' : 'border-slate-300'
                        }`}
                      />
                      <button
                        type="button"
                        disabled={!selectedRow || isSubmittingDrawerUpdate || !drawerUpdateText.trim()}
                        onClick={handleDrawerAddUpdate}
                        className="px-5 py-2.5 rounded-xl bg-[#0f4c81] hover:bg-[#0c3c66] text-white text-sm font-semibold transition disabled:opacity-40 disabled:cursor-not-allowed shrink-0 flex items-center gap-1 shadow-sm cursor-pointer"
                      >
                        {isSubmittingDrawerUpdate ? (
                          <RefreshCw size={14} className="animate-spin" />
                        ) : (
                          '+ Add update'
                        )}
                      </button>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1.5 font-medium">
                      {lang === 'ar' ? 'سيتم التسجيل باسم ' : 'Will be recorded as '}
                      <span className="font-semibold text-slate-600">{currentUserName}</span>
                    </p>
                  </div>

                  {/* Container Updates Log (Latest First) */}
                  <div className="pt-1">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                        {lang === 'ar' ? 'سجل تحديثات الحاويات (Container Updates Log)' : 'Container Updates Log'}
                      </span>
                      <span className="text-[11px] font-semibold text-slate-400">
                        {visibleUpdates.length}
                      </span>
                    </div>

                    {visibleUpdates.length === 0 ? (
                      <div className="py-6 rounded-xl bg-slate-50 border border-slate-100 text-center text-xs text-slate-400 italic font-medium">
                        {lang === 'ar' ? 'لا توجد تحديثات يدوية حتى الآن' : 'No manual updates yet'}
                      </div>
                    ) : (
                      <div className="space-y-2 max-h-72 overflow-y-auto pr-0.5">
                        {visibleUpdates.map((u, uIdx) => {
                          const itemNumber = visibleUpdates.length - uIdx;
                          const isLatest = uIdx === 0;
                          return (
                            <div
                              key={u.id || `${u._cntrLabel}_${uIdx}`}
                              className="flex items-start justify-between gap-3 p-3 rounded-xl border border-slate-200/90 bg-white hover:border-slate-300 transition shadow-2xs"
                            >
                              <div className="flex items-start gap-2.5 min-w-0">
                                <div className="w-6 h-6 rounded-full bg-[#0f4c81] text-white font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                                  {itemNumber}
                                </div>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2 flex-wrap mb-0.5">
                                    <span className="font-mono font-bold text-xs text-slate-800">{u._cntrLabel}</span>
                                    <span className="text-[10.5px] text-slate-400">· {fmtUpdateDateTime(u.createdAtUtc)}</span>
                                    <span className="text-[10.5px] font-semibold text-slate-600">
                                      · {u.createdByName || currentUserName}
                                    </span>
                                  </div>
                                  <p className="text-xs font-semibold text-slate-800 leading-relaxed break-words">
                                    {u.details}
                                  </p>
                                </div>
                              </div>

                              {isLatest && (
                                <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 text-[10.5px] font-semibold border border-emerald-200/70 shrink-0">
                                  latest
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
                <span className="text-[11px] text-slate-400 flex items-center gap-1">
                  <Lock size={12} className="text-slate-400" />
                  {lang === 'ar' ? 'عرض تفاصيل الشحنة (التحديثات فقط متاحة)' : 'Operation Details (Updates Only Editable)'}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openStatusHistoryModal(activeDetailDrawer.shipRef, shipRows)}
                    className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-sky-50 hover:bg-sky-100 text-sky-900 border border-sky-200 shadow-2xs transition cursor-pointer flex items-center gap-1.5"
                  >
                    <History size={12} className="text-sky-700" />
                    <span>{lang === 'ar' ? 'سجل وتاريخ الحالات' : 'Status History'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={closeActiveDetailDrawer}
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
