import { useState, useEffect, useRef, useCallback } from 'react';
import { extractErrorMessage } from '../../../OceanTransportDashboard';
import { addContainerUpdate } from '../../../../../../../services/operationsService';

export default function useContainerUpdates() {
  // Updates Modal State (Append-Only)
  const [updatesModalOpen, setUpdatesModalOpen] = useState(false);
  const [activeUpdateRow, setActiveUpdateRow] = useState(null);
  const [newUpdateText, setNewUpdateText] = useState('');
  const [isSubmittingUpdate, setIsSubmittingUpdate] = useState(false);

  // Active Shipment Read-Only Details + Editable Updates Slide-Over Drawer State
  const [activeDetailDrawer, setActiveDetailDrawer] = useState(null);
  const [drawerUpdateText, setDrawerUpdateText] = useState('');
  const [isSubmittingDrawerUpdate, setIsSubmittingDrawerUpdate] = useState(false);
  const [drawerFocusTarget, setDrawerFocusTarget] = useState(null);
  const [drawerCopied, setDrawerCopied] = useState(false);
  const drawerCopyTimerRef = useRef(null);
  const drawerUpdateInputRef = useRef(null);
  const drawerUpdatesSectionRef = useRef(null);
  const drawerCntrBtnRefs = useRef([]);

  useEffect(() => {
    return () => {
      if (drawerCopyTimerRef.current) clearTimeout(drawerCopyTimerRef.current);
    };
  }, []);

  const closeActiveDetailDrawer = useCallback(() => {
    setActiveDetailDrawer(null);
    setDrawerUpdateText('');
    setDrawerFocusTarget(null);
    setDrawerCopied(false);
  }, []);

  // Auto-scroll and apply clear visual + keyboard focus on open or container selection
  useEffect(() => {
    if (!activeDetailDrawer) return;
    let clearTimerId = null;
    const scrollAndFocus = () => {
      if (activeDetailDrawer.selectedRowId) {
        const inp = drawerUpdateInputRef.current;
        if (inp && !inp.disabled) {
          inp.scrollIntoView({ behavior: 'smooth', block: 'center' });
          inp.focus({ preventScroll: true });
          setDrawerFocusTarget('input');
        }
      } else if ((activeDetailDrawer.rowsSnapshot?.length || 0) > 1) {
        const sec = drawerUpdatesSectionRef.current;
        if (sec) {
          sec.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        const firstBtn = drawerCntrBtnRefs.current[0];
        if (firstBtn) {
          firstBtn.focus({ preventScroll: true });
        }
        setDrawerFocusTarget('selector');
      }
      if (clearTimerId) clearTimeout(clearTimerId);
      clearTimerId = setTimeout(() => setDrawerFocusTarget(null), 1400);
    };
    const rafId = requestAnimationFrame(() => setTimeout(scrollAndFocus, 20));
    const timerId = setTimeout(scrollAndFocus, 160);
    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(timerId);
      if (clearTimerId) clearTimeout(clearTimerId);
    };
  }, [activeDetailDrawer?.shipRef, activeDetailDrawer?.selectedRowId, activeDetailDrawer?.rowsSnapshot?.length]);

  return {
    activeDetailDrawer,
    activeUpdateRow,
    closeActiveDetailDrawer,
    drawerCntrBtnRefs,
    drawerCopied,
    drawerCopyTimerRef,
    drawerFocusTarget,
    drawerUpdateInputRef,
    drawerUpdateText,
    drawerUpdatesSectionRef,
    isSubmittingDrawerUpdate,
    isSubmittingUpdate,
    newUpdateText,
    setActiveDetailDrawer,
    setActiveUpdateRow,
    setDrawerCopied,
    setDrawerUpdateText,
    setIsSubmittingDrawerUpdate,
    setIsSubmittingUpdate,
    setNewUpdateText,
    setUpdatesModalOpen,
    updatesModalOpen,
  };
}

// Plain handlers (no React hooks inside): created on every render after the values they read are declared.
export function createContainerUpdateActions({
  activeDetailDrawer,
  activeExportRows,
  activeImportRows,
  activeUpdateRow,
  currentDir,
  currentUserName,
  drawerUpdateInputRef,
  drawerUpdateText,
  editingShipments,
  isDeliveredTab,
  isServerSide,
  lang,
  newUpdateText,
  notify,
  onUpdateCell,
  savingShipments,
  serverPageRows,
  setActiveDetailDrawer,
  setActiveUpdateRow,
  setDrawerCopied,
  setDrawerUpdateText,
  setIsSubmittingDrawerUpdate,
  setIsSubmittingUpdate,
  setNewUpdateText,
  setUpdatesModalOpen,
}) {

  const openUpdatesModal = (row, shipRef) => {
    setActiveUpdateRow({ row, shipRef });
    setNewUpdateText('');
    setUpdatesModalOpen(true);
  };

  const openActiveDetailDrawer = (shipRef, shipRows, clickedRow = null, isShipmentLevelClick = false) => {
    if (isDeliveredTab || currentDir === 'Deleted') return;
    if (editingShipments[shipRef] || savingShipments[shipRef]) return;
    if (!shipRows || shipRows.length === 0) return;

    const initialRowId =
      shipRows.length === 1
        ? shipRows[0]._rowId
        : !isShipmentLevelClick && clickedRow?._rowId
          ? clickedRow._rowId
          : null;

    setDrawerUpdateText('');
    setDrawerCopied(false);
    setActiveDetailDrawer({
      shipRef,
      dir: currentDir,
      selectedRowId: initialRowId,
      rowsSnapshot: shipRows,
    });
  };

  const persistContainerUpdate = async ({ targetRow, allRows, dir, text }) => {
    const containerId = targetRow._containerId;
    const partnerRow = targetRow._pairId
      ? allRows.find(
          (r) =>
            r._pairId === targetRow._pairId &&
            r._rowId !== targetRow._rowId &&
            r._containerId !== targetRow._containerId
        )
      : null;

    const isDummyOrDraft =
      !containerId ||
      String(containerId).includes('dummy') ||
      !targetRow._operationId ||
      String(targetRow._operationId).startsWith('DRAFT_');

    if (isDummyOrDraft) {
      throw new Error(
        lang === 'ar'
          ? 'يجب حفظ الشحنة في قاعدة البيانات أولاً قبل إضافة تحديثات على الحاوية.'
          : 'Please save the shipment to the database first before adding container updates.'
      );
    }

    const createdUpdate = await addContainerUpdate(containerId, text);

    let partnerCreatedUpdate = null;
    if (partnerRow?._containerId && !String(partnerRow._containerId).includes('dummy')) {
      try {
        partnerCreatedUpdate = await addContainerUpdate(partnerRow._containerId, text);
      } catch (partnerErr) {
        console.warn('Could not add update to partner container:', partnerErr);
      }
    }

    const buildUpdateObj = (res, cId) => ({
      id: res?.id || `local_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      operationContainerId: cId,
      details: res?.details || text,
      createdAtUtc: res?.createdAtUtc || new Date().toISOString(),
      createdByName: res?.createdByName || currentUserName,
    });

    const newObj = buildUpdateObj(createdUpdate, containerId);
    const updatedList = [newObj, ...(targetRow.updates || [])];
    onUpdateCell && onUpdateCell(dir, targetRow._rowId, 'updates', updatedList);

    let partnerUpdatedList = null;
    if (partnerRow) {
      const partnerObj = partnerCreatedUpdate
        ? buildUpdateObj(partnerCreatedUpdate, partnerRow._containerId)
        : newObj;
      partnerUpdatedList = [partnerObj, ...(partnerRow.updates || [])];
      onUpdateCell && onUpdateCell(dir, partnerRow._rowId, 'updates', partnerUpdatedList);
    }

    return { updatedList, partnerRow, partnerUpdatedList };
  };

  const handleAddUpdate = async () => {
    if (!newUpdateText.trim() || !activeUpdateRow) return;
    const text = newUpdateText.trim();
    const targetRow = activeUpdateRow.row;
    const currentList = isServerSide
      ? serverPageRows
      : currentDir === 'Export'
        ? activeExportRows
        : activeImportRows;

    setIsSubmittingUpdate(true);
    try {
      const { updatedList } = await persistContainerUpdate({
        targetRow,
        allRows: currentList,
        dir: currentDir,
        text,
      });

      setActiveUpdateRow((prev) => ({
        ...prev,
        row: {
          ...prev.row,
          updates: updatedList,
        },
      }));

      setNewUpdateText('');
    } catch (err) {
      console.error('Failed to add container update to server:', err);
      const errMsg = extractErrorMessage(err) || err?.message;
      notify(
        errMsg ||
          (lang === 'ar'
            ? 'تعذر حفظ التحديث في قاعدة البيانات. برجاء المحاولة مرة أخرى.'
            : 'Failed to save update to database. Please try again.'),
        'error'
      );
    } finally {
      setIsSubmittingUpdate(false);
    }
  };

  const handleDrawerAddUpdate = async () => {
    if (!drawerUpdateText.trim() || !activeDetailDrawer?.selectedRowId) return;
    const text = drawerUpdateText.trim();
    const drawerDir = activeDetailDrawer.dir || currentDir;
    const sourceList = isServerSide
      ? serverPageRows
      : drawerDir === 'Export'
        ? activeExportRows
        : activeImportRows;
    const liveShipRows = sourceList.filter((r) => r._ref === activeDetailDrawer.shipRef);
    const drawerRows = liveShipRows.length > 0 ? liveShipRows : activeDetailDrawer.rowsSnapshot || [];
    const targetRow = drawerRows.find((r) => r._rowId === activeDetailDrawer.selectedRowId);
    if (!targetRow) return;

    setIsSubmittingDrawerUpdate(true);
    try {
      const { updatedList, partnerRow, partnerUpdatedList } = await persistContainerUpdate({
        targetRow,
        allRows: drawerRows,
        dir: drawerDir,
        text,
      });

      setActiveDetailDrawer((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          rowsSnapshot: (prev.rowsSnapshot || []).map((r) => {
            if (r._rowId === targetRow._rowId) return { ...r, updates: updatedList };
            if (partnerRow && r._rowId === partnerRow._rowId) return { ...r, updates: partnerUpdatedList };
            return r;
          }),
        };
      });

      setDrawerUpdateText('');
      requestAnimationFrame(() => {
        if (drawerUpdateInputRef.current && !drawerUpdateInputRef.current.disabled) {
          drawerUpdateInputRef.current.focus();
        }
      });
    } catch (err) {
      console.error('Failed to add container update from drawer:', err);
      const errMsg = extractErrorMessage(err) || err?.message;
      notify(
        errMsg ||
          (lang === 'ar'
            ? 'تعذر حفظ التحديث في قاعدة البيانات. برجاء المحاولة مرة أخرى.'
            : 'Failed to save update to database. Please try again.'),
        'error'
      );
    } finally {
      setIsSubmittingDrawerUpdate(false);
    }
  };

  return {
    handleAddUpdate,
    handleDrawerAddUpdate,
    openActiveDetailDrawer,
    openUpdatesModal,
  };
}
