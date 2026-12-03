import { useState } from 'react';
import { extractErrorMessage } from '../../../OceanTransportDashboard';

export default function useReopenDelete({
  clearTabPagesCache,
  currentDir,
  debouncedSearchTerm,
  deleteTarget,
  fetchServerPage,
  filters,
  isServerSide,
  lang,
  onDeleteOperation,
  onRefreshDelivered,
  onReopenOperation,
  onToggleStatus,
  page,
  searchTerm,
  setDeleteError,
  setDeleteModalOpen,
  setDeleteTarget,
  setIsSubmittingDelete,
  setServerPageRows,
  setServerTotalCount,
  setStatusMenuOpenRef,
}) {
  const openDeleteModal = (shipRef, shipRows) => {
    if (!shipRows || shipRows.length === 0) return;
    const firstRow = shipRows[0];
    const opId = firstRow._operationId;
    setDeleteTarget({
      shipRef,
      opId,
      shipNo: firstRow.shipNo || shipRef,
      blOrBooking: firstRow.bl || firstRow.booking || shipRef,
      client: firstRow.client,
      line: firstRow.line,
      containersCount: shipRows.length,
      dir: firstRow.operationType || currentDir,
      rows: shipRows,
    });
    setDeleteError('');
    setDeleteModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setIsSubmittingDelete(true);
    setDeleteError('');

    // 1. Optimistic instant removal from local table (0ms instant response)
    if (isServerSide) {
      setServerPageRows((prev) =>
        prev.filter(
          (r) =>
            (target.opId ? r._operationId !== target.opId : true) &&
            (target.shipRef ? r._ref !== target.shipRef && r.shipNo !== target.shipRef : true)
        )
      );
      setServerTotalCount((prev) => Math.max(0, prev - 1));
    }

    try {
      if (target.opId && onDeleteOperation) {
        await onDeleteOperation(target.opId);
      }
      setDeleteModalOpen(false);
      setDeleteTarget(null);
      clearTabPagesCache();

      // 2. Synchronize server page in background
      if (isServerSide) {
        fetchServerPage(page, searchTerm, filters, currentDir);
      }
    } catch (err) {
      // On error, restore server page and keep modal open with error
      if (isServerSide) {
        fetchServerPage(page, searchTerm, filters, currentDir);
      }
      const errMsg = extractErrorMessage(err);
      setDeleteError(errMsg);
    } finally {
      setIsSubmittingDelete(false);
    }
  };

  // Reopen Modal State
  const [reopenModalOpen, setReopenModalOpen] = useState(false);
  const [reopenTarget, setReopenTarget] = useState(null);
  const [reopenReason, setReopenReason] = useState('');
  const [isSubmittingReopen, setIsSubmittingReopen] = useState(false);
  const [reopenError, setReopenError] = useState('');

  const openReopenModal = (shipRef, shipRows) => {
    if (!shipRows || shipRows.length === 0) return;
    const opId = shipRows[0]._operationId;
    setReopenTarget({
      shipRef,
      opId,
      shipmentNumber: shipRows[0].shipNo || shipRef,
      rows: shipRows,
    });
    setReopenReason('');
    setReopenError('');
    setReopenModalOpen(true);
  };

  const openReopenModalForOp = (op) => {
    if (!op) return;
    const isImport = op.operationType === 'Import' || op.operationType === 1;
    const refNum = isImport ? op.importDetails?.mblNumber : op.exportDetails?.bookingNumber;
    setReopenTarget({
      shipRef: op.shipmentNumber || refNum || op.id,
      opId: op.id,
      shipmentNumber: op.shipmentNumber || refNum || op.id,
      rows: [],
    });
    setReopenReason('');
    setReopenError('');
    setReopenModalOpen(true);
  };

  const handleConfirmReopen = async () => {
    if (!reopenReason.trim()) {
      setReopenError(lang === 'ar' ? 'سبب إعادة فتح الشحنة إجباري' : 'Reopen reason is required');
      return;
    }
    if (!reopenTarget?.opId) return;

    setIsSubmittingReopen(true);
    setReopenError('');
    try {
      if (onReopenOperation) {
        await onReopenOperation(reopenTarget.opId, reopenReason.trim());
      }
      setReopenModalOpen(false);
      setReopenTarget(null);
      setReopenReason('');
      clearTabPagesCache();
      fetchServerPage(page, debouncedSearchTerm, filters, currentDir);
      if (onRefreshDelivered) {
        onRefreshDelivered(true);
      }
    } catch (err) {
      const errMsg = extractErrorMessage(err) || 'Failed to reopen operation';
      setReopenError(errMsg);
    } finally {
      setIsSubmittingReopen(false);
    }
  };

  const handleStatusToggle = async (targetRefOrOpId, newStatus) => {
    setStatusMenuOpenRef(null);

    // 1. Optimistic instant update in DataEntryTab (0ms instant response)
    if (isServerSide) {
      if (newStatus === 'Delivered') {
        // Active Import/Export table only displays active operations, remove delivered operation immediately
        setServerPageRows((prev) =>
          prev.filter(
            (r) =>
              r._operationId !== targetRefOrOpId &&
              r._ref !== targetRefOrOpId &&
              r.shipNo !== targetRefOrOpId
          )
        );
        setServerTotalCount((prev) => Math.max(0, prev - 1));
      } else {
        setServerPageRows((prev) =>
          prev.map((r) =>
            r._operationId === targetRefOrOpId ||
              r._ref === targetRefOrOpId ||
              r.shipNo === targetRefOrOpId
              ? { ...r, status: newStatus }
              : r
          )
        );
      }
    }

    // 2. Trigger parent handler to call backend API
    try {
      clearTabPagesCache();
      if (onToggleStatus) {
        await onToggleStatus(currentDir, targetRefOrOpId, newStatus);
      }
      // 3. Silently synchronize page in background
      if (isServerSide) {
        fetchServerPage(page, searchTerm, filters, currentDir);
      }
    } catch (err) {
      // Revert if API failed
      if (isServerSide) {
        fetchServerPage(page, searchTerm, filters, currentDir);
      }
    }
  };

  return {
    handleConfirmDelete,
    handleConfirmReopen,
    handleStatusToggle,
    isSubmittingReopen,
    openDeleteModal,
    openReopenModal,
    openReopenModalForOp,
    reopenError,
    reopenModalOpen,
    reopenReason,
    reopenTarget,
    setReopenModalOpen,
    setReopenReason,
  };
}
