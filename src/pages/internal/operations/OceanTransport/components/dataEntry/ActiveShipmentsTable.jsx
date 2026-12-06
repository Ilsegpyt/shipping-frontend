import ShipmentRow from './ShipmentRow';

export default function ActiveShipmentsTable({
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
  gridRef,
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
  handleTableScroll,
  handleTableWheel,
  handleTakeOverShipment,
  handleTopScroll,
  handleUnmergePair,
  highlightedShipRef,
  isDeliveredTab,
  isLoading,
  isLoadingDelivered,
  isPageLoading,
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
  paginatedShipments,
  portOptions,
  savingShipments,
  selectedOps,
  setSelectedOps,
  setStatusMenuOpenRef,
  shipmentErrors,
  startEditingShipment,
  statusMenuOpenRef,
  tableScrollWidth,
  toggleSelectOp,
  toggleUnmerge,
  topScrollRef,
  transporterOptions,
  user,
}) {
  return (
    <div className="space-y-1">
      {/* Top Synchronized Horizontal Scrollbar */}
      <div
        ref={topScrollRef}
        onScroll={handleTopScroll}
        className="w-full overflow-x-auto overflow-y-hidden h-2.5 bg-slate-100 hover:bg-slate-200/70 border border-slate-200/80 rounded-t-lg transition-colors cursor-pointer scrollbar-thin"
        title={lang === 'ar' ? 'اسحب للتحرك يميناً ويساراً في الجدول من الأعلى' : 'Drag to scroll table horizontally from top'}
      >
        <div style={{ width: `${Math.max(tableScrollWidth, 5500)}px`, minWidth: `${Math.max(tableScrollWidth, 5500)}px`, height: '1px' }} />
      </div>

      <div
        className="egrid"
        ref={gridRef}
        onScroll={handleTableScroll}
        onWheel={handleTableWheel}
      >
        <table id="eTable">
          <thead>
            <tr>
              {cols.map((c) => {
                if (c.k === 'sel') {
                  const isAllSelected =
                    paginatedShipments.length > 0 &&
                    paginatedShipments.every((s, idx) => selectedOps.has(s[0]?._ref || `ship_${idx}`));

                  return (
                    <th
                      key={c.k}
                      className={`grp-${c.g} text-center`}
                      style={{ width: `${c.w}px`, minWidth: `${c.w}px` }}
                    >
                      <div className="flex flex-col items-center justify-center gap-1">
                        <div>{c.h}</div>
                        <input
                          type="checkbox"
                          checked={isAllSelected}
                          onChange={() => {
                            if (isAllSelected) {
                              setSelectedOps(new Set());
                            } else {
                              const allRefs = paginatedShipments.map(
                                (s, idx) => s[0]?._ref || `ship_${idx}`
                              );
                              setSelectedOps(new Set(allRefs));
                            }
                          }}
                          className="w-4 h-4 rounded text-sky-600 border-slate-300 focus:ring-sky-500 cursor-pointer"
                          title="تحديد الكل / إلغاء التحديد"
                        />
                      </div>
                    </th>
                  );
                }

                return (
                  <th
                    key={c.k}
                    className={`grp-${c.g} text-center`}
                    style={{ width: `${c.w}px`, minWidth: `${c.w}px`, textAlign: 'center' }}
                  >
                    <div className="flex items-center justify-center gap-1 w-full text-center">
                      <span className="font-bold text-[11.5px] leading-tight text-center">{c.h}</span>
                      {c.locked && (
                        <span className="text-[11px] opacity-75 select-none shrink-0" title="Append-only column (لا يمكن تعديل السجلات السابقة)">🔒</span>
                      )}
                    </div>
                    <div className="text-[9.5px] opacity-75 font-medium leading-tight text-center mt-0.5">{c.ar}</div>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {(isLoading || isPageLoading || (isDeliveredTab && isLoadingDelivered)) ? (
              Array.from({ length: 8 }).map((_, rIdx) => {
                const isEvenShipment = Math.floor(rIdx / 2) % 2 === 0;
                return (
                  <tr
                    key={`skel_row_${rIdx}`}
                    className={`border-b border-slate-100 ${isEvenShipment ? 'bg-white' : 'bg-slate-50/40'}`}
                  >
                    {cols.map((c, cIdx) => {
                      const widthClass = c.k === 'sel' ? 'w-4'
                        : c.k === 'vol' ? 'w-8'
                          : c.k === 'shipNo' ? 'w-20'
                            : c.k === 'client' ? 'w-28'
                              : c.k === 'bl' || c.k === 'booking' ? 'w-24'
                                : c.k === 'line' ? 'w-24'
                                  : c.k === 'cntr' ? 'w-28'
                                    : c.k === 'status' ? 'w-20'
                                      : 'w-16';

                      return (
                        <td
                          key={`skel_${rIdx}_${c.k || cIdx}`}
                          className="py-2.5 px-2 text-center"
                          style={{ width: `${c.w}px`, minWidth: `${c.w}px` }}
                        >
                          <div
                            className={`h-4.5 rounded-lg bg-slate-200/70 animate-pulse mx-auto ${widthClass}`}
                            style={{
                              animationDelay: `${(rIdx * 50) + (cIdx * 10)}ms`,
                              opacity: 0.6 + ((rIdx % 3) * 0.15),
                            }}
                          />
                        </td>
                      );
                    })}
                  </tr>
                );
              })
            ) : paginatedShipments.length === 0 ? (
              <tr>
                <td colSpan={cols.length} className="text-center py-12 text-slate-400">
                  No shipments available.
                </td>
              </tr>
            ) : (
              paginatedShipments.flatMap((shipRows, shipIdx) => {
                const rowSpan = shipRows.length;
                const shipRef = shipRows[0]?._ref || `ship_${shipIdx}`;

                const isShipmentEditing = !!editingShipments[shipRef];
                const isSavingThisShipment = !!savingShipments[shipRef];

                const renderedRows = shipRows.map((r, rIdx) => (
                  <ShipmentRow
                    key={r._rowId || `${shipIdx}_${rIdx}`}
                    availableDrafts={availableDrafts}
                    canDelete={canDelete}
                    canReopen={canReopen}
                    canTakeOver={canTakeOver}
                    cancelEditingShipment={cancelEditingShipment}
                    checkDuplicateCarOn20={checkDuplicateCarOn20}
                    checkingLock={checkingLock}
                    cols={cols}
                    currentDir={currentDir}
                    currentUserName={currentUserName}
                    destinationOptions={destinationOptions}
                    editingShipments={editingShipments}
                    fmtEnteredDate={fmtEnteredDate}
                    getTerminalsForPort={getTerminalsForPort}
                    handleCarChange={handleCarChange}
                    handleCheckAndEditShipment={handleCheckAndEditShipment}
                    handleDiscardDraft={handleDiscardDraft}
                    handleDriverChange={handleDriverChange}
                    handleMergePair={handleMergePair}
                    handleMergedColChange={handleMergedColChange}
                    handleMobChange={handleMobChange}
                    handleRestoreDraft={handleRestoreDraft}
                    handleSaveShipmentAction={handleSaveShipmentAction}
                    handleStatusToggle={handleStatusToggle}
                    handleTakeOverShipment={handleTakeOverShipment}
                    handleUnmergePair={handleUnmergePair}
                    highlightedShipRef={highlightedShipRef}
                    isDeliveredTab={isDeliveredTab}
                    lang={lang}
                    lookups={lookups}
                    mergedCols={mergedCols}
                    notify={notify}
                    onUpdateCell={onUpdateCell}
                    openActiveDetailDrawer={openActiveDetailDrawer}
                    openDeleteModal={openDeleteModal}
                    openReopenModal={openReopenModal}
                    openStatusHistoryModal={openStatusHistoryModal}
                    openUpdatesModal={openUpdatesModal}
                    openingEdit={openingEdit}
                    portOptions={portOptions}
                    r={r}
                    rIdx={rIdx}
                    rowSpan={rowSpan}
                    savingShipments={savingShipments}
                    selectedOps={selectedOps}
                    setStatusMenuOpenRef={setStatusMenuOpenRef}
                    shipIdx={shipIdx}
                    shipRef={shipRef}
                    shipRows={shipRows}
                    shipmentErrors={shipmentErrors}
                    startEditingShipment={startEditingShipment}
                    statusMenuOpenRef={statusMenuOpenRef}
                    toggleSelectOp={toggleSelectOp}
                    toggleUnmerge={toggleUnmerge}
                    transporterOptions={transporterOptions}
                    user={user}
                  />
                ));

                if (shipIdx > 0) {
                  const spacerRow = (
                    <tr
                      key={`shipment_gap_${shipRef}_${shipIdx}`}
                      className="shipment-divider-row select-none pointer-events-none"
                      aria-hidden="true"
                    >
                      <td
                        colSpan={cols.length}
                        style={{
                          padding: 0,
                          height: '24px',
                          border: 'none',
                          background: 'transparent',
                        }}
                      >
                        <div
                          style={{
                            height: '24px',
                            display: 'flex',
                            alignItems: 'center',
                            padding: '0 4px',
                          }}
                        >
                          <div
                            style={{
                              width: '100%',
                              height: '2px',
                              background: 'linear-gradient(90deg, #94a3b8 0%, #cbd5e1 20%, #e2e8f0 50%, #cbd5e1 80%, #94a3b8 100%)',
                              borderRadius: '999px',
                              opacity: 0.7,
                            }}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                  return [spacerRow, ...renderedRows];
                }

                return renderedRows;
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
