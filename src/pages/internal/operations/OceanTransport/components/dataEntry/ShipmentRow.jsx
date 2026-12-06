import { Save, FileSpreadsheet, CheckCircle2, RefreshCw, Edit3, X, Loader2, Lock, Unlock, ChevronDown, AlertTriangle, Trash2, History } from 'lucide-react';
import SearchableSelect from '../../../../../../components/common/SearchableSelect';
import { CONTAINER_TYPES, is20Container, PAIR_MERGE_COLS } from '../../constants';
import { fmtDay, fmtTime12 } from '../../tptEngine';
import { normalizeContainerType } from '../../operationsAdapter';
import SourceBadge from './SourceBadge';
import { isLockActive, fmtTimeOnly } from './dateTimeUtils';
import FastDateInput from './FastDateInput';
import FastTimeInput from './FastTimeInput';
import { isShipmentMatch } from './lib/shipmentList';

export default function ShipmentRow({
  availableDrafts,
  canDelete,
  canReopen,
  canTakeOver,
  cancelEditingShipment,
  checkDuplicateCarOn20,
  checkingLock,
  cols,
  currentDir,
  currentUserName,
  destinationOptions,
  editingShipments,
  fmtEnteredDate,
  getTerminalsForPort,
  handleCarChange,
  handleCheckAndEditShipment,
  handleDiscardDraft,
  handleDriverChange,
  handleMergePair,
  handleMergedColChange,
  handleMobChange,
  handleRestoreDraft,
  handleSaveShipmentAction,
  handleStatusToggle,
  handleTakeOverShipment,
  handleUnmergePair,
  highlightedShipRef,
  isDeliveredTab,
  lang,
  lookups,
  mergedCols,
  notify,
  onUpdateCell,
  openActiveDetailDrawer,
  openDeleteModal,
  openReopenModal,
  openStatusHistoryModal,
  openUpdatesModal,
  openingEdit,
  portOptions,
  r,
  rIdx,
  rowSpan,
  savingShipments,
  selectedOps,
  setStatusMenuOpenRef,
  shipIdx,
  shipRef,
  shipRows,
  shipmentErrors,
  startEditingShipment,
  statusMenuOpenRef,
  toggleSelectOp,
  toggleUnmerge,
  transporterOptions,
  user,
}) {
  const isFirstRow = rIdx === 0;
  const isHighlighted = highlightedShipRef && (shipRef === highlightedShipRef || r.shipNo === highlightedShipRef || isShipmentMatch(shipRows, highlightedShipRef));

  const isPairFirst = !!(r._pairId && shipRows[rIdx + 1]?._pairId === r._pairId);
  const isPairSecond = !!(r._pairId && shipRows[rIdx - 1]?._pairId === r._pairId);
  const nextRow = shipRows[rIdx + 1];
  const isDelivered = r.status === 'Delivered';
  const canMergeWithNext = !isDelivered && !r._pairId && nextRow && !nextRow._pairId && is20Container(r.size) && is20Container(nextRow.size);

  return (
    <tr
      key={r._rowId || `${shipIdx}_${rIdx}`}
      data-ship-ref={shipRef}
      data-ship-no={r.shipNo || ''}
      data-op-id={r._operationId || ''}
      data-bl={r.bl || ''}
      data-booking={r.booking || ''}
      id={isFirstRow ? `shipment-row-${shipRef}` : undefined}
      tabIndex={isFirstRow ? -1 : undefined}
      className={`outline-none transition-colors duration-500 ${isHighlighted ? 'bg-sky-100/70 ring-2 ring-sky-400 ring-inset font-medium' : ''
        }`}
    >
      {cols.map((c) => {
        const canUnmerge = c.canUnmerge === true;
        const isMergedCol = canUnmerge ? (mergedCols[`${shipRef}_${c.k}`] === true) : (c.uniq === true);

        // If merged across whole shipment, only render on first row with rowSpan
        if (isMergedCol && !isFirstRow) {
          return null;
        }

        // If pair merged, skip on second row
        const isPairCol = PAIR_MERGE_COLS.includes(c.k) && !isMergedCol;
        if (isPairCol && isPairSecond) {
          return null;
        }

        const effectiveRowSpan = isMergedCol ? rowSpan : (isPairCol && isPairFirst ? 2 : 1);
        const isPairMerged = isPairCol && isPairFirst;

        let val = r[c.k] ?? '';
        if (isMergedCol && (!val || /^[-—\s]+$/.test(String(val).trim()))) {
          const found = shipRows.find(
            (row) => row[c.k] && String(row[c.k]).trim() && !/^[-—\s]+$/.test(String(row[c.k]).trim())
          );
          if (found) {
            val = found[c.k];
          }
        }
        if (c.k === 'missDoc' && val && /^[-—\s]+$/.test(String(val).trim())) {
          val = '';
        }
        if (c.k === 'bl' && !val && r.booking) val = r.booking;
        if (c.k === 'reopenReason' && !val && r.reopenReason) val = r.reopenReason;
        if (c.k === 'reopenedAt' && !val) val = r.reopenedAt || (r.reopenedAtUtc ? String(r.reopenedAtUtc).slice(0, 10) : '');
        const isDelivered = r.status === 'Delivered';
        const isShipmentEditing = !!editingShipments[shipRef];
        const isSavingThisShipment = !!savingShipments[shipRef];

        // By default, if shipment is NOT in edit mode OR is delivered OR is currently saving, fields are read-only
        let isReadOnly = !isShipmentEditing || isDelivered || isSavingThisShipment;
        let isDisabled = !isShipmentEditing || isDelivered || isSavingThisShipment;
        let inputPlaceholder = '';

        const isActiveClickable =
          !isDeliveredTab &&
          currentDir !== 'Deleted' &&
          !isShipmentEditing &&
          !isSavingThisShipment &&
          !['actions', 'sel', 'status', 'updates'].includes(c.k);
        const isShipmentLevelClick = isMergedCol || c.k === 'opEntered';
        const handleCellDrawerClick = (e) => {
          if (!isActiveClickable) return;
          if (e?.target && e.target.closest('button, a, input[type="checkbox"]')) return;
          const selText = window.getSelection ? String(window.getSelection() || '') : '';
          if (selText.trim().length > 0) return;
          openActiveDetailDrawer(shipRef, shipRows, r, isShipmentLevelClick);
        };

        const valStr = val !== null && val !== undefined ? String(val).trim() : '';
        const nonEditableLabel = lang === 'ar' ? 'حقل غير قابل للتعديل' : 'Non-editable field';
        const nonEditableTitle = valStr ? `${valStr} (${nonEditableLabel})` : nonEditableLabel;

        let cellTitle = isDelivered
          ? (valStr
            ? `${valStr} (${lang === 'ar' ? 'العملية مسلّمة - Delivered' : 'Delivered'})`
            : (lang === 'ar' ? 'العملية مسلّمة ولا يمكن تعديلها (Delivered)' : 'Delivered shipment'))
          : !isShipmentEditing
            ? (valStr
              ? `${valStr} (${lang === 'ar' ? 'انقر لعرض التفاصيل وإضافة تحديث' : 'Click to view details & add update'})`
              : (lang === 'ar' ? 'انقر لعرض التفاصيل وإضافة تحديث' : 'Click to view details & add update'))
            : valStr;

        if (currentDir === 'Export') {
          // Booking No., Client, Shipping Line, POL are strictly non-editable
          if (['booking', 'client', 'line', 'pol', 'vol', 'clrType', 'oper'].includes(c.k)) {
            isReadOnly = true;
            isDisabled = true;
            cellTitle = nonEditableTitle;
          }

          // Clearance Type rules:
          const clr = String(r.clrType || '').toUpperCase();
          if (clr === 'BOSLA') {
            // If BOSLA: Certificate Number is NOT allowed to be edited
            if (c.k === 'cert') {
              isReadOnly = true;
              isDisabled = true;
              inputPlaceholder = 'غير مسموح للكتابة (BOSLA)';
              const boslaMsg = lang === 'ar' ? 'غير مسموح بالكتابة في رقم الشهادة لأن نوع التخليص بوصلة' : 'Not allowed to edit Certificate Number for BOSLA';
              cellTitle = valStr ? `${valStr} (${boslaMsg})` : boslaMsg;
            }
          } else if (clr === 'CERT') {
            // If CERT: Customs is NOT allowed to be edited
            if (c.k === 'customs') {
              isReadOnly = true;
              isDisabled = true;
              inputPlaceholder = 'غير مسموح للكتابة (CERT)';
              const certMsg = lang === 'ar' ? 'غير مسموح بالكتابة في الجمارك لأن نوع التخليص شهادة (CERT)' : 'Not allowed to edit Customs for CERT';
              cellTitle = valStr ? `${valStr} (${certMsg})` : certMsg;
            }
          }

          // Shipment # is editable when in edit mode
          if (c.k === 'shipNo') {
            isReadOnly = !isShipmentEditing || isDelivered || isSavingThisShipment;
            isDisabled = !isShipmentEditing || isDelivered || isSavingThisShipment;
            if (isReadOnly && !isDelivered) {
              cellTitle = valStr
                ? `${valStr} (${lang === 'ar' ? 'انقر على "تعديل" لتعديل هذه الشحنة' : 'Click "Edit" to edit'})`
                : (lang === 'ar' ? 'انقر على زر "تعديل" لتعديل هذه الشحنة' : 'Click "Edit" to edit');
            }
          }
        } else {
          // Import direction immutable columns
          const isImmutableCol = [
            'client',
            'line',
            'bl',
            'booking',
            'pod',
            'pol',
            'pow',
            'clrType',
            'vol',
            'oper',
          ].includes(c.k);
          if (isImmutableCol) {
            isReadOnly = true;
            isDisabled = true;
            cellTitle = nonEditableTitle;
          }
        }

        // Column: Reopen Reason
        if (c.k === 'reopenReason') {
          const displayReason = r.reopenReason || val || '';
          return (
            <td
              key={c.k}
              rowSpan={isMergedCol ? rowSpan : 1}
              style={{
                width: `${c.w}px`,
                minWidth: `${c.w}px`,
                verticalAlign: 'middle',
                padding: '4px 0',
              }}
            >
              <div
                className={`cbox grp-${c.g}`}
                style={{
                  width: '100%',
                  minWidth: `${c.w - 12}px`,
                  height: '34px',
                  minHeight: '34px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '0 8px',
                }}
              >
                {displayReason ? (
                  <span
                    className="text-xs font-semibold text-amber-900 bg-amber-50/90 border border-amber-200 px-2 py-0.5 rounded truncate max-w-full block"
                    title={`سبب الفتح: ${displayReason}`}
                  >
                    {displayReason}
                  </span>
                ) : (
                  <span className="text-[11px] text-slate-400 select-none italic">—</span>
                )}
              </div>
            </td>
          );
        }

        // Column: Reopen Date
        if (c.k === 'reopenedAt') {
          const displayDate = r.reopenedAt || (r.reopenedAtUtc ? String(r.reopenedAtUtc).slice(0, 10) : '') || val || '';
          return (
            <td
              key={c.k}
              rowSpan={isMergedCol ? rowSpan : 1}
              style={{
                width: `${c.w}px`,
                minWidth: `${c.w}px`,
                verticalAlign: 'middle',
                padding: '4px 0',
              }}
            >
              <div
                className={`cbox grp-${c.g}`}
                style={{
                  width: '100%',
                  minWidth: `${c.w - 12}px`,
                  height: '34px',
                  minHeight: '34px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '0 8px',
                }}
              >
                {displayDate ? (
                  <span
                    className="text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 px-2 py-0.5 rounded font-mono"
                    title={`تاريخ الفتح: ${displayDate}`}
                  >
                    {displayDate}
                  </span>
                ) : (
                  <span className="text-[11px] text-slate-400 select-none italic">—</span>
                )}
              </div>
            </td>
          );
        }

        // Column: Actions (Edit / Save / Cancel per shipment)
        if (c.k === 'actions') {
          const hasError = shipmentErrors[shipRef];
          return (
            <td
              key={c.k}
              rowSpan={rowSpan}
              style={{
                width: `${c.w}px`,
                minWidth: `${c.w}px`,
                verticalAlign: 'middle',
                textAlign: 'center',
                padding: '6px 4px',
              }}
            >
              <div className="flex flex-col items-center justify-center gap-1.5 w-full">
                {isShipmentEditing ? (
                  <>
                    <button
                      type="button"
                      disabled={isSavingThisShipment}
                      onClick={() => handleSaveShipmentAction(shipRef, shipRows)}
                      className="inline-flex items-center justify-center gap-1 w-full px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm transition disabled:opacity-50 cursor-pointer"
                      title="حفظ التعديلات في قاعدة البيانات"
                    >
                      {isSavingThisShipment ? (
                        <Loader2 size={13} className="animate-spin" />
                      ) : (
                        <Save size={13} />
                      )}
                      <span>
                        {isSavingThisShipment
                          ? (lang === 'ar' ? 'جاري الحفظ...' : 'Saving...')
                          : (lang === 'ar' ? 'حفظ' : 'Save')}
                      </span>
                    </button>
                    {availableDrafts[shipRef] && (
                      <div className="inline-flex items-center justify-between w-full rounded-lg bg-amber-50 text-amber-900 border border-amber-300 shadow-2xs overflow-hidden">
                        <button
                          type="button"
                          disabled={isSavingThisShipment}
                          onClick={() => handleRestoreDraft(shipRef)}
                          className="inline-flex items-center justify-center gap-1 flex-1 py-1 px-1.5 text-[10px] font-bold hover:bg-amber-100 transition disabled:opacity-50 cursor-pointer"
                          title={lang === 'ar' ? 'استرجاع التعديلات التي تم حفظها كمسودة سابقة' : 'Restore saved draft edits'}
                        >
                          <FileSpreadsheet size={11} className="text-amber-600 shrink-0" />
                          <span className="truncate">{lang === 'ar' ? 'استرجاع المسودة' : 'Restore Draft'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={isSavingThisShipment}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDiscardDraft(shipRef);
                          }}
                          className="p-1 text-amber-700 hover:text-rose-700 hover:bg-rose-100 transition cursor-pointer border-s border-amber-200"
                          title={lang === 'ar' ? 'تجاهل وحذف المسودة' : 'Discard draft'}
                        >
                          <X size={11} />
                        </button>
                      </div>
                    )}
                    <button
                      type="button"
                      disabled={isSavingThisShipment}
                      onClick={() => cancelEditingShipment(shipRef)}
                      className="inline-flex items-center justify-center gap-1 w-full px-2 py-1 rounded-lg text-[11px] font-medium bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-300 transition disabled:opacity-50 cursor-pointer"
                      title="إلغاء التعديلات واسترجاع القيم السابقة"
                    >
                      <X size={12} />
                      <span>{lang === 'ar' ? 'إلغاء' : 'Cancel'}</span>
                    </button>
                    {hasError && (
                      <div
                        onClick={() => notify(`${lang === 'ar' ? 'خطأ أثناء الحفظ:' : 'Save error:'} ${hasError}`, 'error')}
                        className="flex items-center justify-center gap-1 w-full px-1.5 py-1 rounded-md bg-rose-50 border border-rose-300 text-[10px] text-rose-700 font-semibold cursor-pointer hover:bg-rose-100 transition shadow-xs text-center"
                        title={`${hasError} (انقر لرؤية التفاصيل كاملة)`}
                      >
                        <AlertTriangle size={11} className="text-rose-600 shrink-0" />
                        <span className="truncate max-w-[80px]">{hasError}</span>
                      </div>
                    )}
                  </>
                ) : isDelivered ? (
                  canReopen ? (
                    <button
                      type="button"
                      onClick={() => openReopenModal(shipRef, shipRows)}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-300 hover:bg-amber-100 shadow-sm transition cursor-pointer"
                      title={lang === 'ar' ? 'إعادة فتح هذه الشحنة المسلّمة لتصبح قابلة للتعديل مجدداً' : 'Reopen delivered shipment to allow editing'}
                    >
                      <Unlock size={13} />
                      <span>{lang === 'ar' ? 'إعادة فتح' : 'Reopen'}</span>
                    </button>
                  ) : (
                    <div
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-100 text-slate-500 border border-slate-200"
                      title={lang === 'ar' ? 'العملية مُسلّمة. لا تملك صلاحية إعادة فتح العمليات' : 'Delivered. You do not have permission to reopen'}
                    >
                      <Lock size={12} />
                      <span>{lang === 'ar' ? 'مُسلّم' : 'Delivered'}</span>
                    </div>
                  )
                ) : (shipRows[0]?._lockedByUserId && String(shipRows[0]._lockedByUserId).toLowerCase() !== String(user?.id || user?.userId || "").toLowerCase() && isLockActive(shipRows[0]._lockedAtUtc, 10)) ? (
                  <div className="flex flex-col items-center gap-1.5 w-full">
                    <button
                      type="button"
                      disabled={checkingLock[shipRef]}
                      onClick={() => handleCheckAndEditShipment(shipRef, shipRows)}
                      className="group inline-flex flex-col items-center justify-center gap-0.5 w-full px-2 py-1.5 rounded-lg text-[11px] font-semibold bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 hover:border-amber-400 shadow-2xs text-center transition cursor-pointer disabled:opacity-60"
                      title={lang === "ar" ? "الشحنة مقفولة حالياً. انقر هنا للتحقق مما إذا كان زميلك قد انتهى والبدء في التعديل فوراً دون رفرش" : "Locked. Click to check if lock is free and start editing immediately"}
                    >
                      <div className="flex items-center gap-1 font-bold text-amber-800">
                        {checkingLock[shipRef] ? (
                          <RefreshCw size={12} className="animate-spin text-amber-600" />
                        ) : (
                          <Lock size={12} className="text-amber-600 group-hover:scale-110 transition" />
                        )}
                        <span>
                          {checkingLock[shipRef]
                            ? (lang === "ar" ? "جاري الفحص..." : "Checking...")
                            : (lang === "ar" ? "قيد التعديل" : "Locked")}
                        </span>
                      </div>
                      <span className="text-[10px] text-amber-700 truncate max-w-[90px] font-medium">
                        {(shipRows[0] || r)._lockedByName || (lang === "ar" ? "مستخدم آخر" : "Other User")}
                      </span>
                      <span className="text-[9px] text-amber-600/90 font-normal underline decoration-dotted mt-0.5">
                        {lang === "ar" ? "انقر للتحقق والبدء" : "Click to check and edit"}
                      </span>
                    </button>

                    {canTakeOver && (
                      <button
                        type="button"
                        onClick={() => handleTakeOverShipment(shipRef, shipRows)}
                        className="inline-flex items-center justify-center gap-1 w-full px-2 py-1 rounded-lg text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 hover:border-indigo-300 shadow-2xs transition cursor-pointer"
                        title={lang === "ar" ? "سحب القفل للبدء في التعديل بصفتك مدير" : "Take over lock as manager"}
                      >
                        <Unlock size={11} className="text-indigo-600" />
                        <span>{lang === "ar" ? "فك القفل" : "Take Over"}</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-1.5 w-full">
                    <button
                      type="button"
                      disabled={openingEdit[shipRef]}
                      onClick={() => startEditingShipment(shipRef, shipRows)}
                      className={`inline-flex items-center justify-center gap-1.5 w-full px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-sky-50 text-sky-700 border border-sky-300 hover:bg-sky-100 hover:border-sky-400 shadow-sm transition cursor-pointer ${openingEdit[shipRef] ? 'opacity-60 cursor-not-allowed' : ''
                        }`}
                      title={lang === "ar" ? "فتح وضع التعديل لهذه الشحنة" : "Edit shipment"}
                    >
                      {openingEdit[shipRef] ? (
                        <Loader2 size={13} className="animate-spin text-sky-600" />
                      ) : (
                        <Edit3 size={13} />
                      )}
                      <span>{lang === "ar" ? "تعديل" : "Edit"}</span>
                    </button>
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => openDeleteModal(shipRef, shipRows)}
                        className="inline-flex items-center justify-center gap-1 w-full px-2 py-1 rounded-lg text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 hover:border-rose-300 shadow-2xs transition cursor-pointer"
                        title={lang === "ar" ? "حذف هذه الشحنة ونقلها للمحذوفات" : "Delete shipment"}
                      >
                        <Trash2 size={12} className="text-rose-600" />
                        <span>{lang === "ar" ? "حذف" : "Delete"}</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            </td>
          );
        }

        // 0.9 Column: Source (read-only badge)
        if (c.k === 'source') {
          return (
            <td
              key={c.k}
              rowSpan={rowSpan}
              style={{
                width: `${c.w}px`,
                minWidth: `${c.w}px`,
                verticalAlign: 'middle',
                padding: '4px',
                textAlign: 'center',
              }}
            >
              <SourceBadge source={r.source} lang={lang} />
            </td>
          );
        }

        // 1. Column: Operation / entered (Card matching User Image 1)
        if (c.k === 'opEntered') {
          return (
            <td
              key={c.k}
              rowSpan={rowSpan}
              style={{
                width: `${c.w}px`,
                minWidth: `${c.w}px`,
                verticalAlign: 'middle',
                padding: '4px',
              }}
            >
              <div
                onClick={handleCellDrawerClick}
                title={isActiveClickable ? (lang === 'ar' ? 'انقر لعرض تفاصيل الشحنة وإضافة تحديث' : 'Click to view shipment details & add update') : undefined}
                className={`flex flex-col items-center justify-center py-2 px-3 rounded-2xl border border-slate-200/90 bg-gradient-to-b from-white to-sky-50/40 shadow-sm text-center w-full min-h-[58px] ${isActiveClickable ? 'cursor-pointer hover:border-sky-400 hover:shadow-md transition-all' : ''}`}
              >
                <span className="text-[12px] font-semibold text-slate-700 tracking-tight leading-tight">
                  {r._ref}
                </span>
                <span className="text-[10px] text-slate-500 my-0.5 leading-tight font-medium">
                  {fmtEnteredDate(r._createdAtUtc)}
                </span>
                <span className="text-[12px] font-bold text-slate-900 leading-tight">
                  {r.oper || r._createdByName || '—'}
                </span>
              </div>
            </td>
          );
        }

        // 1.1 Column: Delivered By
        if (c.k === 'deliveredBy') {
          let deliverer = r.deliveredBy || r.deliveredByName || r.deliveredByUserId || '';
          if (user && (deliverer === user.id || deliverer === user.userId)) {
            deliverer = currentUserName;
          }
          if (!deliverer || /^[0-9a-f]{8}-[0-9a-f]{4}/i.test(deliverer)) {
            deliverer = r.deliveredByName || r._createdByName || r.oper || '—';
          }
          return (
            <td
              key={c.k}
              rowSpan={rowSpan}
              style={{
                width: `${c.w}px`,
                minWidth: `${c.w}px`,
                verticalAlign: 'middle',
                padding: '4px',
                textAlign: 'center',
              }}
            >
              <div
                className="flex items-center justify-center py-2 px-3 rounded-2xl border border-slate-200/90 bg-gradient-to-b from-white to-sky-50/40 shadow-xs text-center w-full min-h-[46px]"
                title={deliverer}
              >
                <span className="text-[12px] font-bold text-slate-800 leading-tight truncate">
                  {deliverer}
                </span>
              </div>
            </td>
          );
        }

        // 1.2 Column: Delivered At
        if (c.k === 'deliveredAt') {
          const dateVal = fmtEnteredDate(r.deliveredAtUtc || r.deliveredAt);
          return (
            <td
              key={c.k}
              rowSpan={rowSpan}
              style={{
                width: `${c.w}px`,
                minWidth: `${c.w}px`,
                verticalAlign: 'middle',
                padding: '4px',
                textAlign: 'center',
              }}
            >
              <div
                className="flex items-center justify-center py-2 px-2.5 rounded-2xl border border-slate-200/90 bg-gradient-to-b from-white to-sky-50/40 shadow-xs text-center w-full min-h-[46px]"
                title={dateVal || '—'}
              >
                <span className="text-[11px] font-semibold text-slate-600 leading-tight whitespace-nowrap">
                  {dateVal || '—'}
                </span>
              </div>
            </td>
          );
        }

        // 2. Column: Select (Checkbox matching User Image 1)
        if (c.k === 'sel') {
          const isSelected = selectedOps.has(shipRef);
          return (
            <td
              key={c.k}
              rowSpan={rowSpan}
              style={{
                width: `${c.w}px`,
                minWidth: `${c.w}px`,
                verticalAlign: 'middle',
                textAlign: 'center',
              }}
            >
              <div className="flex items-center justify-center w-full">
                <input
                  type="checkbox"
                  checked={isSelected}
                  onChange={() => toggleSelectOp(shipRef)}
                  className="w-4 h-4 rounded text-sky-600 border-slate-300 focus:ring-sky-500 cursor-pointer"
                  title="تحديد العملية"
                />
              </div>
            </td>
          );
        }

        // 3. Column: Status (Always Merged per Shipment, Non-Unmergeable, Modern Custom Popover)
        if (c.k === 'status') {
          const isDeliveredStatus = r.status === 'Delivered';
          const isMenuOpen = statusMenuOpenRef === shipRef;

          return (
            <td
              key={c.k}
              rowSpan={rowSpan}
              style={{
                width: `${c.w}px`,
                minWidth: `${c.w}px`,
                verticalAlign: 'middle',
                padding: '4px',
                textAlign: 'center',
              }}
            >
              <div className="status-menu-container relative flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-2xl border border-slate-200/90 bg-gradient-to-b from-white to-sky-50/40 shadow-xs text-center w-full min-h-[46px]">
                {isDeliveredTab ? (
                  /* In Delivered tab: display clean locked/delivered pill */
                  <div
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-300 shadow-2xs select-none"
                    title={lang === 'ar' ? 'العملية مسلّمة (Delivered)' : 'Delivered shipment'}
                  >
                    <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                    <span>Delivered</span>
                    <Lock size={12} className="text-emerald-600/80" />
                  </div>
                ) : (
                  /* In Import / Export: interactive custom pill dropdown */
                  <>
                    <button
                      type="button"
                      onClick={() => setStatusMenuOpenRef((prev) => (prev === shipRef ? null : shipRef))}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold border transition shadow-2xs cursor-pointer select-none ${isDeliveredStatus
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100 hover:border-emerald-400'
                        : 'bg-sky-50 text-sky-800 border-sky-300 hover:bg-sky-100 hover:border-sky-400'
                        }`}
                      title={lang === 'ar' ? 'تغيير حالة الشحنة' : 'Change status'}
                    >
                      <span
                        className={`w-2 h-2 rounded-full ${isDeliveredStatus ? 'bg-emerald-500' : 'bg-sky-500 animate-pulse'
                          }`}
                      ></span>
                      <span>{r.status || 'Open'}</span>
                      <ChevronDown
                        size={13}
                        className={`transition-transform duration-150 ${isMenuOpen ? 'rotate-180' : ''
                          } ${isDeliveredStatus ? 'text-emerald-600' : 'text-sky-600'}`}
                      />
                    </button>

                    {/* Custom Floating Popover Menu (Zero native select styling) */}
                    {isMenuOpen && (
                      <div
                        className="absolute top-full mt-1.5 z-50 w-36 bg-white rounded-2xl border border-slate-200/90 shadow-xl p-1.5 flex flex-col gap-1 text-xs font-semibold animate-in fade-in zoom-in-95"
                        style={{ minWidth: '130px' }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            handleStatusToggle(r._operationId || r._ref, 'Open');
                          }}
                          className={`flex items-center justify-between w-full px-3 py-2 rounded-xl transition text-left cursor-pointer ${!isDeliveredStatus
                            ? 'bg-sky-50 text-sky-900 font-bold border border-sky-200'
                            : 'text-slate-700 hover:bg-slate-50'
                            }`}
                        >
                          <div className="flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full bg-sky-500"></span>
                            <span>Open</span>
                          </div>
                          {!isDeliveredStatus && <CheckCircle2 size={13} className="text-sky-600" />}
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            handleStatusToggle(r._operationId || r._ref, 'Delivered');
                          }}
                          className={`flex items-center justify-between w-full px-3 py-2 rounded-xl transition text-left cursor-pointer ${isDeliveredStatus
                            ? 'bg-emerald-50 text-emerald-900 font-bold border border-emerald-200'
                            : 'text-slate-700 hover:bg-slate-50'
                            }`}
                        >
                          <div className="flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                            <span>Delivered</span>
                          </div>
                          {isDeliveredStatus && <CheckCircle2 size={13} className="text-emerald-600" />}
                        </button>
                      </div>
                    )}
                  </>
                )}

                {/* Status History / Audit Log Trigger */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    openStatusHistoryModal(shipRef, shipRows);
                  }}
                  className="w-7 h-7 rounded-xl flex items-center justify-center text-slate-400 hover:text-sky-600 hover:bg-white hover:border-slate-200 transition border border-transparent shadow-2xs shrink-0 cursor-pointer"
                  title={lang === 'ar' ? 'سجل وتاريخ تغيرات الحالة (Status History Timeline)' : 'Status History Timeline'}
                >
                  <History size={14} />
                </button>
              </div>
            </td>
          );
        }

        // 3b. Column: Terminal (Editable dropdown list filtered by POD in Import / POL in Export)
        if (c.k === 'terminal' && (currentDir === 'Import' || currentDir === 'Export')) {
          const rowPortId = currentDir === 'Import' ? r.podId : r.polId;
          const rowTerminalOptions = getTerminalsForPort(rowPortId);
          const termMatch = (lookups.portTerminals || []).find(
            (t) =>
              (r.terminalId && t.id === r.terminalId) ||
              ((!rowPortId || t.portId === rowPortId) &&
                ((t.name || '').toLowerCase().trim() === String(val || '').toLowerCase().trim() ||
                  (t.code || '').toLowerCase().trim() === String(val || '').toLowerCase().trim() ||
                  t.id === val))
          );
          const selectedTermVal = termMatch
            ? (termMatch.code ? `${termMatch.name} (${termMatch.code})` : termMatch.name)
            : (val || '');

          return (
            <td
              key={c.k}
              rowSpan={isMergedCol ? rowSpan : 1}
              style={{
                width: `${c.w}px`,
                minWidth: `${c.w}px`,
                verticalAlign: 'middle',
                padding: '4px 0',
              }}
            >
              <div
                onClick={handleCellDrawerClick}
                title={cellTitle}
                className={`cbox grp-${c.g} ${isActiveClickable ? 'cursor-pointer hover:border-sky-400 hover:bg-sky-50/30 transition-all' : ''}`}
                style={{
                  width: '100%',
                  minWidth: `${c.w - 12}px`,
                  height: '34px',
                  minHeight: '34px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <div className={`w-full ${isActiveClickable ? 'pointer-events-none' : ''}`}>
                  <SearchableSelect
                    compact={true}
                    value={selectedTermVal}
                    disabled={isDisabled || (!rowPortId && rowTerminalOptions.length === 0)}
                    allowCustom={true}
                    title={cellTitle}
                    placeholder={lang === 'ar' ? '-- اختر المحطة --' : 'Select Terminal'}
                    options={rowTerminalOptions}
                    onChange={(nextTerm, opt) => {
                      const tObj = opt?.raw || opt?.item || (lookups.portTerminals || []).find(
                        (t) =>
                          (!rowPortId || t.portId === rowPortId) &&
                          ((t.name || '').toLowerCase().trim() === String(nextTerm || '').toLowerCase().trim() ||
                            (t.code || '').toLowerCase().trim() === String(nextTerm || '').toLowerCase().trim() ||
                            t.id === nextTerm)
                      );
                      const finalName = tObj ? tObj.name : (nextTerm || '');
                      const finalId = tObj ? tObj.id : null;
                      if (isMergedCol) {
                        handleMergedColChange(shipRows, 'terminal', finalName);
                        handleMergedColChange(shipRows, 'terminalId', finalId);
                      } else {
                        onUpdateCell && onUpdateCell(currentDir, r._rowId, 'terminal', finalName);
                        onUpdateCell && onUpdateCell(currentDir, r._rowId, 'terminalId', finalId);
                      }
                    }}
                  />
                </div>
              </div>
            </td>
          );
        }

        // 4. Column: POD (Editable dropdown list)
        if (c.k === 'pod' && currentDir === 'Export') {
          const podMatch = (lookups.ports || []).find(
            (p) => (p.name || '').toLowerCase().trim() === String(val || '').toLowerCase().trim() ||
              (p.code || '').toLowerCase().trim() === String(val || '').toLowerCase().trim() ||
              p.id === val ||
              (r.podId && p.id === r.podId)
          );
          const selectedPodVal = podMatch ? podMatch.name : (val || '');

          return (
            <td
              key={c.k}
              rowSpan={isMergedCol ? rowSpan : 1}
              style={{
                width: `${c.w}px`,
                minWidth: `${c.w}px`,
                verticalAlign: 'middle',
                padding: '4px 0',
              }}
            >
              <div
                onClick={handleCellDrawerClick}
                title={cellTitle}
                className={`cbox grp-${c.g} ${isActiveClickable ? 'cursor-pointer hover:border-sky-400 hover:bg-sky-50/30 transition-all' : ''}`}
                style={{
                  width: '100%',
                  minWidth: `${c.w - 12}px`,
                  height: '34px',
                  minHeight: '34px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <div className={`w-full ${isActiveClickable ? 'pointer-events-none' : ''}`}>
                  <SearchableSelect
                    compact={true}
                    value={selectedPodVal}
                    disabled={isDisabled}
                    allowCustom={true}
                    title={cellTitle}
                    placeholder="Select POD"
                    options={portOptions}
                    onChange={(nextPort, opt) => {
                      const match = opt?.raw || opt?.item || (lookups.ports || []).find(
                        (p) => (p.name || '').toLowerCase().trim() === String(nextPort || '').toLowerCase().trim() ||
                          (p.code || '').toLowerCase().trim() === String(nextPort || '').toLowerCase().trim() ||
                          p.id === nextPort
                      );
                      const finalName = match ? match.name : nextPort;
                      const finalId = match ? match.id : null;
                      if (isMergedCol) {
                        handleMergedColChange(shipRows, 'pod', finalName);
                        handleMergedColChange(shipRows, 'podId', finalId);
                      } else {
                        onUpdateCell && onUpdateCell(currentDir, r._rowId, 'pod', finalName);
                        onUpdateCell && onUpdateCell(currentDir, r._rowId, 'podId', finalId);
                      }
                    }}
                  />
                </div>
              </div>
            </td>
          );
        }

        // 5. Column: POW (Editable dropdown list)
        if (c.k === 'pow' && currentDir === 'Export') {
          const powMatch = (lookups.ports || []).find(
            (p) => (p.name || '').toLowerCase().trim() === String(val || '').toLowerCase().trim() ||
              (p.code || '').toLowerCase().trim() === String(val || '').toLowerCase().trim() ||
              p.id === val ||
              (r.powId && p.id === r.powId)
          );
          const selectedPowVal = powMatch ? powMatch.name : (val || '');

          return (
            <td
              key={c.k}
              rowSpan={isMergedCol ? rowSpan : 1}
              style={{
                width: `${c.w}px`,
                minWidth: `${c.w}px`,
                verticalAlign: 'middle',
                padding: '4px 0',
              }}
            >
              <div
                onClick={handleCellDrawerClick}
                title={cellTitle}
                className={`cbox grp-${c.g} ${isActiveClickable ? 'cursor-pointer hover:border-sky-400 hover:bg-sky-50/30 transition-all' : ''}`}
                style={{
                  width: '100%',
                  minWidth: `${c.w - 12}px`,
                  height: '34px',
                  minHeight: '34px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <div className={`w-full ${isActiveClickable ? 'pointer-events-none' : ''}`}>
                  <SearchableSelect
                    compact={true}
                    value={selectedPowVal}
                    disabled={isDisabled}
                    allowCustom={true}
                    title={cellTitle}
                    placeholder={lang === 'ar' ? '-- اختياري --' : 'None (Optional)'}
                    options={portOptions}
                    onChange={(nextPow, opt) => {
                      const pObj = opt?.raw || opt?.item || (lookups.ports || []).find(
                        (p) => (p.name || '').toLowerCase().trim() === String(nextPow || '').toLowerCase().trim() ||
                          (p.code || '').toLowerCase().trim() === String(nextPow || '').toLowerCase().trim() ||
                          p.id === nextPow
                      );
                      const finalName = pObj ? pObj.name : nextPow;
                      const finalId = pObj ? pObj.id : null;
                      if (isMergedCol) {
                        handleMergedColChange(shipRows, 'pow', finalName);
                        handleMergedColChange(shipRows, 'powId', finalId);
                      } else {
                        onUpdateCell && onUpdateCell(currentDir, r._rowId, 'pow', finalName);
                        onUpdateCell && onUpdateCell(currentDir, r._rowId, 'powId', finalId);
                      }
                    }}
                  />
                </div>
              </div>
            </td>
          );
        }

        // 6. Column: CNTR Type (size - Dropdown list)
        if (c.k === 'size') {
          return (
            <td
              key={c.k}
              rowSpan={effectiveRowSpan}
              style={{
                width: `${c.w}px`,
                minWidth: `${c.w}px`,
                verticalAlign: 'middle',
                padding: '4px 0',
              }}
            >
              <div
                onClick={handleCellDrawerClick}
                title={cellTitle}
                className={`cbox grp-${c.g} flex flex-col items-center justify-center ${isActiveClickable ? 'cursor-pointer hover:border-sky-400 hover:bg-sky-50/30 transition-all' : ''}`}
                style={{
                  width: '100%',
                  minWidth: `${c.w - 12}px`,
                  minHeight: '34px',
                  padding: '2px',
                }}
              >
                <select
                  value={normalizeContainerType(val)}
                  disabled={isDisabled}
                  onChange={(e) =>
                    onUpdateCell && onUpdateCell(currentDir, r._rowId, 'size', e.target.value)
                  }
                  className={`w-full text-xs font-semibold bg-transparent outline-none px-1 truncate ${isActiveClickable ? 'pointer-events-none' : 'cursor-pointer'} ${!normalizeContainerType(val) ? 'text-slate-400 italic font-normal' : 'text-slate-700 font-semibold'
                    }`}
                  title="نوع ومقاس الحاوية (Container Type)"
                >
                  <option value="" className="text-slate-400 font-normal">
                    {lang === 'ar' ? '-- اختر نوع ومقاس الحاوية --' : '-- Select Type --'}
                  </option>
                  {CONTAINER_TYPES.map((ct) => (
                    <option key={ct.value} value={ct.value}>
                      {ct.label}
                    </option>
                  ))}
                </select>

                {canMergeWithNext && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!isShipmentEditing || isDisabled) {
                        notify(
                          lang === 'ar'
                            ? 'يجب فتح وضع التعديل (Edit) للشحنة أولاً لدمج الحاويات'
                            : 'Please enable edit mode first to merge containers',
                          'warning'
                        );
                        return;
                      }
                      handleMergePair(shipRef, r._rowId, nextRow._rowId);
                    }}
                    className={`w-full mt-1 py-0.5 px-1 border rounded text-[10px] font-bold flex items-center justify-center gap-1 shadow-2xs transition-colors ${
                      !isShipmentEditing || isDisabled
                        ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed opacity-60'
                        : 'bg-sky-50 hover:bg-sky-100 text-sky-700 hover:text-sky-900 border-sky-300 cursor-pointer'
                    }`}
                    title={
                      !isShipmentEditing || isDisabled
                        ? (lang === 'ar' ? 'يجب فتح وضع التعديل أولاً لدمج 2×20\'' : 'Enable edit mode first to merge 2x20\'')
                        : (lang === 'ar' ? 'دمج الحاويتين على نفس الشاحنة (2×20\')' : 'Merge 2x20\' containers on same truck')
                    }
                  >
                    <span>🔗</span>
                    <span>{lang === 'ar' ? 'دمج 2×20\'' : 'Merge 2x20\''}</span>
                  </button>
                )}

                {isPairFirst && (
                  <div
                    className={`w-full mt-1 flex items-center justify-between px-1.5 py-0.5 border rounded text-[9px] font-bold ${
                      !isShipmentEditing || isDisabled
                        ? 'bg-slate-50 border-slate-200 text-slate-500'
                        : 'bg-sky-50 border-sky-200 text-sky-700'
                    }`}
                  >
                    <span>🔗 {lang === 'ar' ? 'مدمجة 1/2' : 'Paired 1/2'}</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (!isShipmentEditing || isDisabled) {
                          notify(
                            lang === 'ar'
                              ? 'يجب فتح وضع التعديل (Edit) للشحنة أولاً لفك دمج الحاويات'
                              : 'Please enable edit mode first to unmerge containers',
                            'warning'
                          );
                          return;
                        }
                        handleUnmergePair(shipRef, r._pairId);
                      }}
                      className={`font-bold ml-1 ${
                        !isShipmentEditing || isDisabled
                          ? 'text-slate-400 hover:text-slate-500 cursor-not-allowed'
                          : 'text-rose-600 hover:text-rose-800 cursor-pointer'
                      }`}
                      title={
                        !isShipmentEditing || isDisabled
                          ? (lang === 'ar' ? 'يجب فتح وضع التعديل أولاً لفك الدمج' : 'Enable edit mode first to unmerge')
                          : (lang === 'ar' ? 'فك الدمج' : 'Unmerge')
                      }
                    >
                      ✕
                    </button>
                  </div>
                )}

                {isPairSecond && (
                  <div
                    className={`w-full mt-1 flex items-center justify-between px-1.5 py-0.5 border rounded text-[9px] font-bold ${
                      !isShipmentEditing || isDisabled
                        ? 'bg-slate-50 border-slate-200 text-slate-500'
                        : 'bg-sky-50 border-sky-200 text-sky-700'
                    }`}
                  >
                    <span>🔗 {lang === 'ar' ? 'مدمجة 2/2' : 'Paired 2/2'}</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (!isShipmentEditing || isDisabled) {
                          notify(
                            lang === 'ar'
                              ? 'يجب فتح وضع التعديل (Edit) للشحنة أولاً لفك دمج الحاويات'
                              : 'Please enable edit mode first to unmerge containers',
                            'warning'
                          );
                          return;
                        }
                        handleUnmergePair(shipRef, r._pairId);
                      }}
                      className={`font-bold ml-1 ${
                        !isShipmentEditing || isDisabled
                          ? 'text-slate-400 hover:text-slate-500 cursor-not-allowed'
                          : 'text-rose-600 hover:text-rose-800 cursor-pointer'
                      }`}
                      title={
                        !isShipmentEditing || isDisabled
                          ? (lang === 'ar' ? 'يجب فتح وضع التعديل أولاً لفك الدمج' : 'Enable edit mode first to unmerge')
                          : (lang === 'ar' ? 'فك الدمج' : 'Unmerge')
                      }
                    >
                      ✕
                    </button>
                  </div>
                )}
              </div>
            </td>
          );
        }

        // 7. Column: Latest Updates (Append-only updates per container with modal popup)
        if (c.k === 'updates') {
          const rawUpdates = Array.isArray(r.updates) ? r.updates : [];
          const containerUpdates = rawUpdates.filter(
            (up) => !up.details || (!up.details.startsWith('Export container updated') && !up.details.startsWith('Import container updated'))
          );
          const latestUpdate = containerUpdates.length > 0 ? containerUpdates[0] : null;
          const updatesCount = containerUpdates.length;

          return (
            <td
              key={c.k}
              rowSpan={effectiveRowSpan}
              style={{
                width: `${c.w}px`,
                minWidth: `${c.w}px`,
                verticalAlign: 'middle',
                padding: '4px 0',
              }}
            >
              <div
                onClick={() => openUpdatesModal(r, shipRef)}
                className={`cbox grp-${c.g} cursor-pointer hover:border-sky-400 hover:shadow-md transition-all`}
                style={{
                  width: '100%',
                  minWidth: `${c.w - 12}px`,
                  height: isPairMerged ? '76px' : '34px',
                  minHeight: isPairMerged ? '76px' : '34px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: updatesCount > 0 ? 'space-between' : 'center',
                  padding: '0 8px',
                }}
                title="انقر لفتح وإضافة التحديثات (Append-only Updates)"
              >
                {updatesCount > 0 ? (
                  <>
                    <div className="flex items-center gap-1.5 min-w-0 flex-1 truncate">
                      <span className="text-[11px] font-semibold text-slate-800 truncate">
                        {latestUpdate.details}
                      </span>
                      <span className="text-[10px] text-slate-500 shrink-0 font-medium">
                        {latestUpdate.createdByName || 'User'} · {fmtTimeOnly(latestUpdate.createdAtUtc)}
                      </span>
                    </div>
                    <span className="shrink-0 ml-1.5 w-5 h-5 rounded-full bg-cyan-600 text-white text-[10px] font-bold flex items-center justify-center shadow-xs">
                      {updatesCount}
                    </span>
                  </>
                ) : (
                  <span className="text-[11px] text-slate-400 italic font-medium">
                    No updates yet
                  </span>
                )}
              </div>
            </td>
          );
        }

        // 8. Column: Transporter (trucker - Dropdown list from DB lookups with merge/unmerge support)
        if (c.k === 'trucker') {
          const truckerTitle = val ? `${val} (${lang === 'ar' ? 'مقاول النقل' : 'Transporter'})` : (lang === 'ar' ? 'مقاول النقل' : 'Transporter');
          return (
            <td
              key={c.k}
              rowSpan={effectiveRowSpan}
              title={truckerTitle}
              style={{
                width: `${c.w}px`,
                minWidth: `${c.w}px`,
                verticalAlign: 'middle',
                padding: '4px 0',
              }}
            >
              <div
                onClick={handleCellDrawerClick}
                className={`cbox grp-${c.g} relative ${isActiveClickable ? 'cursor-pointer hover:border-sky-400 hover:bg-sky-50/30 transition-all' : ''}`}
                title={isActiveClickable ? cellTitle : truckerTitle}
                style={{
                  width: '100%',
                  minWidth: `${c.w - 12}px`,
                  height: isPairMerged ? '76px' : '34px',
                  minHeight: isPairMerged ? '76px' : '34px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  paddingLeft: '6px',
                  paddingRight: canUnmerge && isFirstRow ? '32px' : '6px',
                }}
              >
                {canUnmerge && isFirstRow && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleUnmerge(shipRef, c.k);
                    }}
                    className="unmerge-btn"
                    title={isMergedCol ? (lang === 'ar' ? 'فصل الخانات حسب عدد الحاويات (Unmerge)' : 'Unmerge across containers') : (lang === 'ar' ? 'دمج الخانات (Merge)' : 'Merge across containers')}
                  >
                    {isMergedCol ? (
                      /* Unmerge icon: Overlapping rectangles (Image 2) */
                      <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6">
                        <rect x="2" y="2" width="8" height="8" rx="1.5" />
                        <rect x="6" y="6" width="8" height="8" rx="1.5" />
                      </svg>
                    ) : (
                      /* Merge icon: 2x2 grid (Image 3) */
                      <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6">
                        <rect x="2" y="2" width="12" height="12" rx="1.5" />
                        <line x1="8" y1="2" x2="8" y2="14" />
                        <line x1="2" y1="8" x2="14" y2="8" />
                      </svg>
                    )}
                  </button>
                )}

                <div className={`w-full ${isActiveClickable ? 'pointer-events-none' : ''}`}>
                  <SearchableSelect
                    compact={true}
                    value={val}
                    disabled={isDisabled || isReadOnly}
                    placeholder={lang === 'ar' ? '-- اختر المقاول --' : 'Select Transporter'}
                    options={transporterOptions}
                    onChange={(selectedName, opt) => {
                      const match = opt?.item || (lookups.transporters || []).find((t) => t.name === selectedName || t.id === selectedName);
                      const truckerId = match ? match.id : null;
                      if (isMergedCol) {
                        handleMergedColChange(shipRows, 'trucker', selectedName);
                        if (truckerId !== null && truckerId !== undefined) {
                          handleMergedColChange(shipRows, 'truckerId', truckerId);
                        }
                      } else {
                        onUpdateCell && onUpdateCell(currentDir, r._rowId, 'trucker', selectedName);
                        if (truckerId !== null && truckerId !== undefined) {
                          onUpdateCell && onUpdateCell(currentDir, r._rowId, 'truckerId', truckerId);
                        }
                      }
                    }}
                  />
                </div>
              </div>
            </td>
          );
        }

        // 8. Column: MOB (Driver phone number with automatic driver name autofill)
        if (c.k === 'mob') {
          return (
            <td
              key={c.k}
              rowSpan={effectiveRowSpan}
              style={{
                width: `${c.w}px`,
                minWidth: `${c.w}px`,
                verticalAlign: 'middle',
                padding: '4px 0',
              }}
            >
              <div
                onClick={handleCellDrawerClick}
                title={cellTitle}
                className={`cbox grp-${c.g} ${isActiveClickable ? 'cursor-pointer hover:border-sky-400 hover:bg-sky-50/30 transition-all' : ''}`}
                style={{
                  width: '100%',
                  minWidth: `${c.w - 12}px`,
                  height: isPairMerged ? '76px' : '34px',
                  minHeight: isPairMerged ? '76px' : '34px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <input
                  type="text"
                  value={val}
                  readOnly={isReadOnly}
                  disabled={isDisabled}
                  placeholder="010..."
                  onChange={(e) => handleMobChange(e.target.value, r._rowId)}
                  title="أدخل رقم السائق وسينزل الاسم تلقائياً"
                  style={{
                    width: '100%',
                    minWidth: `${c.w - 24}px`,
                    textAlign: 'start',
                    cursor: isActiveClickable ? 'pointer' : (isReadOnly ? 'not-allowed' : 'text'),
                    pointerEvents: isActiveClickable ? 'none' : 'auto',
                    opacity: isReadOnly ? 0.78 : 1,
                  }}
                />
              </div>
            </td>
          );
        }

        // 8.1 Column: Car No. (car - with lookups from vehicles database)
        if (c.k === 'car') {
          return (
            <td
              key={c.k}
              rowSpan={effectiveRowSpan}
              style={{
                width: `${c.w}px`,
                minWidth: `${c.w}px`,
                verticalAlign: 'middle',
                padding: '4px 0',
              }}
            >
              <div
                onClick={handleCellDrawerClick}
                title={cellTitle}
                className={`cbox grp-${c.g} ${isActiveClickable ? 'cursor-pointer hover:border-sky-400 hover:bg-sky-50/30 transition-all' : ''}`}
                style={{
                  width: '100%',
                  minWidth: `${c.w - 12}px`,
                  height: isPairMerged ? '76px' : '34px',
                  minHeight: isPairMerged ? '76px' : '34px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <input
                  type="text"
                  list="vehicles-lookup-datalist"
                  autoComplete="off"
                  value={val}
                  readOnly={isReadOnly}
                  disabled={isDisabled}
                  placeholder="رقم السيارة..."
                  onChange={(e) => handleCarChange(e.target.value, r._rowId)}
                  onBlur={(e) => checkDuplicateCarOn20(e.target.value, r._rowId)}
                  title="أدخل رقم السيارة أو اختر من القائمة"
                  style={{
                    width: '100%',
                    minWidth: `${c.w - 24}px`,
                    textAlign: 'start',
                    cursor: isActiveClickable ? 'pointer' : (isReadOnly ? 'not-allowed' : 'text'),
                    pointerEvents: isActiveClickable ? 'none' : 'auto',
                    opacity: isReadOnly ? 0.78 : 1,
                    backgroundColor: isReadOnly ? 'transparent' : (isShipmentEditing ? '#ffffff' : 'transparent'),
                    borderRadius: isReadOnly ? '0px' : '6px',
                    padding: isReadOnly ? '2px 4px' : '4px 8px',
                    border: isReadOnly ? '1px solid transparent' : '1px solid #bae6fd',
                    color: isReadOnly ? '#334155' : '#0f172a',
                  }}
                />
              </div>
            </td>
          );
        }

        // 8.2 Column: Driver Name (driver - with lookups from drivers database)
        if (c.k === 'driver') {
          return (
            <td
              key={c.k}
              rowSpan={effectiveRowSpan}
              style={{
                width: `${c.w}px`,
                minWidth: `${c.w}px`,
                verticalAlign: 'middle',
                padding: '4px 0',
              }}
            >
              <div
                onClick={handleCellDrawerClick}
                title={cellTitle}
                className={`cbox grp-${c.g} ${isActiveClickable ? 'cursor-pointer hover:border-sky-400 hover:bg-sky-50/30 transition-all' : ''}`}
                style={{
                  width: '100%',
                  minWidth: `${c.w - 12}px`,
                  height: isPairMerged ? '76px' : '34px',
                  minHeight: isPairMerged ? '76px' : '34px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <input
                  type="text"
                  list="drivers-lookup-datalist"
                  autoComplete="off"
                  value={val}
                  readOnly={isReadOnly}
                  disabled={isDisabled}
                  placeholder="اسم السائق..."
                  onChange={(e) => handleDriverChange(e.target.value, r._rowId)}
                  title="أدخل اسم السائق أو اختر من القائمة"
                  style={{
                    width: '100%',
                    minWidth: `${c.w - 24}px`,
                    textAlign: 'start',
                    cursor: isActiveClickable ? 'pointer' : (isReadOnly ? 'not-allowed' : 'text'),
                    pointerEvents: isActiveClickable ? 'none' : 'auto',
                    opacity: isReadOnly ? 0.78 : 1,
                    backgroundColor: isReadOnly ? 'transparent' : (isShipmentEditing ? '#ffffff' : 'transparent'),
                    borderRadius: isReadOnly ? '0px' : '6px',
                    padding: isReadOnly ? '2px 4px' : '4px 8px',
                    border: isReadOnly ? '1px solid transparent' : '1px solid #bae6fd',
                    color: isReadOnly ? '#334155' : '#0f172a',
                  }}
                />
              </div>
            </td>
          );
        }

        // 8.5 Column: Destination (dest - Dropdown from database lookups with merge/unmerge support)
        if (c.k === 'dest') {
          const destList = (lookups.destinations || []).map((d) => (typeof d === 'string' ? d : d.name));
          const hasVal = !val || destList.some((opt) => opt.toLowerCase() === String(val).toLowerCase());

          return (
            <td
              key={c.k}
              rowSpan={isMergedCol ? rowSpan : 1}
              style={{
                width: `${c.w}px`,
                minWidth: `${c.w}px`,
                verticalAlign: 'middle',
                padding: '4px 0',
              }}
            >
              <div
                onClick={handleCellDrawerClick}
                title={cellTitle}
                className={`cbox grp-${c.g} relative ${isActiveClickable ? 'cursor-pointer hover:border-sky-400 hover:bg-sky-50/30 transition-all' : ''}`}
                style={{
                  width: '100%',
                  minWidth: `${c.w - 12}px`,
                  height: '34px',
                  minHeight: '34px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  paddingLeft: '6px',
                  paddingRight: canUnmerge && isFirstRow ? '32px' : '6px',
                }}
              >
                {canUnmerge && isFirstRow && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleUnmerge(shipRef, c.k);
                    }}
                    className="unmerge-btn"
                    title={isMergedCol ? 'فصل الخانات حسب عدد الحاويات (Unmerge)' : 'دمج الخانات (Merge)'}
                  >
                    {isMergedCol ? (
                      <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6">
                        <rect x="2" y="2" width="8" height="8" rx="1.5" />
                        <rect x="6" y="6" width="8" height="8" rx="1.5" />
                      </svg>
                    ) : (
                      <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6">
                        <rect x="2" y="2" width="12" height="12" rx="1.5" />
                        <line x1="8" y1="2" x2="8" y2="14" />
                        <line x1="2" y1="8" x2="14" y2="8" />
                      </svg>
                    )}
                  </button>
                )}

                <div className={`w-full ${isActiveClickable ? 'pointer-events-none' : ''}`}>
                  <SearchableSelect
                    compact={true}
                    value={val}
                    disabled={isDisabled || isReadOnly}
                    placeholder={lang === 'ar' ? '-- اختر الوجهة --' : '-- Select Destination --'}
                    options={(() => {
                      // Legacy rows may hold a destination no longer in the lookup list:
                      // show it for this row only, without allowing new custom values.
                      const saved = val == null ? '' : String(val).trim();
                      if (!saved) return destinationOptions;
                      const key = saved.toLowerCase();
                      const known = destinationOptions.some((o) =>
                        String(o.value).toLowerCase().trim() === key ||
                        String(o.label).toLowerCase().trim() === key
                      );
                      return known ? destinationOptions : [...destinationOptions, { value: val, label: saved }];
                    })()}
                    onChange={(selectedVal) => {
                      if (isMergedCol) {
                        handleMergedColChange(shipRows, c.k, selectedVal);
                      } else {
                        onUpdateCell && onUpdateCell(currentDir, r._rowId, c.k, selectedVal);
                      }
                    }}
                  />
                </div>
              </div>
            </td>
          );
        }

        // 9. Generic Cell (including missDoc with merge/unmerge)
        const isStrictlyMerged = isMergedCol && !canUnmerge && rowSpan > 1;
        const cellHeight = isPairMerged ? 76 : (isStrictlyMerged ? Math.round(rowSpan * 24) : 34);

        return (
          <td
            key={c.k}
            rowSpan={effectiveRowSpan}
            title={cellTitle}
            style={{
              width: `${c.w}px`,
              minWidth: `${c.w}px`,
              verticalAlign: 'middle',
              padding: '4px 0',
            }}
          >
            <div
              onClick={handleCellDrawerClick}
              className={`cbox grp-${c.g} relative ${isActiveClickable ? 'cursor-pointer hover:border-sky-400 hover:bg-sky-50/30 transition-all' : ''}`}
              title={cellTitle}
              style={{
                width: '100%',
                minWidth: `${c.w - 12}px`,
                height: `${cellHeight}px`,
                minHeight: `${cellHeight}px`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                paddingLeft: '6px',
                paddingRight: canUnmerge && isFirstRow ? '32px' : '6px',
                borderRadius: isStrictlyMerged ? '14px' : '11px',
                transition: 'height 0.2s ease, min-height 0.2s ease',
              }}
            >
              {canUnmerge && isFirstRow && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleUnmerge(shipRef, c.k);
                  }}
                  className="unmerge-btn"
                  title={isMergedCol ? 'فصل الخانات حسب عدد الحاويات (Unmerge)' : 'دمج الخانات (Merge)'}
                >
                  {isMergedCol ? (
                    /* Unmerge icon: Overlapping rectangles (Image 2) */
                    <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6">
                      <rect x="2" y="2" width="8" height="8" rx="1.5" />
                      <rect x="6" y="6" width="8" height="8" rx="1.5" />
                    </svg>
                  ) : (
                    /* Merge icon: 2x2 grid (Image 3) */
                    <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6">
                      <rect x="2" y="2" width="12" height="12" rx="1.5" />
                      <line x1="8" y1="2" x2="8" y2="14" />
                      <line x1="2" y1="8" x2="14" y2="8" />
                    </svg>
                  )}
                </button>
              )}

              {isReadOnly ? (
                <span
                  dir="auto"
                  className="truncate block w-full select-text text-xs leading-normal"
                  title={cellTitle}
                  style={{
                    textAlign: isMergedCol ? 'center' : 'start',
                    fontWeight: isMergedCol ? '600' : 'normal',
                    color: '#334155',
                    padding: '2px 4px',
                  }}
                >
                  {c.t === 'date'
                    ? (val ? fmtDay(val) : '—')
                    : c.t === 'time'
                      ? (val ? fmtTime12(val) : '—')
                      : (val !== '' && val !== null && val !== undefined ? String(val) : '—')}
                </span>
              ) : c.t === 'date' ? (
                <FastDateInput
                  value={val}
                  onChange={(nextVal) => {
                    if (isReadOnly) return;
                    if (isMergedCol) {
                      handleMergedColChange(shipRows, c.k, nextVal);
                    } else {
                      onUpdateCell && onUpdateCell(currentDir, r._rowId, c.k, nextVal);
                    }
                  }}
                  disabled={isDisabled}
                  readOnly={isReadOnly}
                  placeholder={inputPlaceholder}
                  isMergedCol={isMergedCol}
                  minWidth={c.w - 24}
                  cellTitle={cellTitle}
                />
              ) : c.t === 'time' ? (
                <FastTimeInput
                  value={val}
                  onChange={(nextVal) => {
                    if (isReadOnly) return;
                    if (isMergedCol) {
                      handleMergedColChange(shipRows, c.k, nextVal);
                    } else {
                      onUpdateCell && onUpdateCell(currentDir, r._rowId, c.k, nextVal);
                    }
                  }}
                  disabled={isDisabled}
                  readOnly={isReadOnly}
                  placeholder={inputPlaceholder}
                  isMergedCol={isMergedCol}
                  minWidth={c.w - 24}
                  cellTitle={cellTitle}
                />
              ) : (
                <input
                  type="text"
                  dir="auto"
                  value={val !== null && val !== undefined ? val : ''}
                  readOnly={isReadOnly}
                  disabled={isDisabled}
                  placeholder={inputPlaceholder}
                  onChange={(e) => {
                    if (isReadOnly) return;
                    if (isMergedCol) {
                      handleMergedColChange(shipRows, c.k, e.target.value);
                    } else {
                      onUpdateCell && onUpdateCell(currentDir, r._rowId, c.k, e.target.value);
                    }
                  }}
                  title={cellTitle}
                  style={{
                    width: '100%',
                    minWidth: `${c.w - 24}px`,
                    textAlign: isMergedCol ? 'center' : 'start',
                    fontWeight: isMergedCol ? '600' : 'normal',
                    cursor: 'text',
                    backgroundColor: '#ffffff',
                    borderRadius: '6px',
                    padding: '4px 8px',
                    border: '1px solid #bae6fd',
                    boxShadow: '0 1px 2px rgba(14, 165, 233, 0.15)',
                    color: '#0f172a',
                  }}
                />
              )}
            </div>
          </td>
        );
      })}
    </tr>
  );
}
