import { useState, useEffect } from 'react';
import { getOperationStatusAudits } from '../../../../../../../services/operationsService';

export default function useStatusHistory({
  activeDetailDrawer,
  closeActiveDetailDrawer,
  currentDir,
  currentUserName,
  isExternalModalOpen,
  lang,
  user,
}) {
  // Status History Drawer State & Fetcher
  const [statusHistoryOpen, setStatusHistoryOpen] = useState(false);
  const [statusHistoryTarget, setStatusHistoryTarget] = useState(null);
  const [statusHistoryList, setStatusHistoryList] = useState([]);
  const [isLoadingStatusHistory, setIsLoadingStatusHistory] = useState(false);

  // Close active details drawer on Escape (unless Status History or Email/Excel modal is open on top)
  useEffect(() => {
    if (!activeDetailDrawer) return;
    const handleEsc = (e) => {
      if (e.key === 'Escape' && !statusHistoryOpen && !isExternalModalOpen) {
        closeActiveDetailDrawer();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [activeDetailDrawer, statusHistoryOpen, isExternalModalOpen, closeActiveDetailDrawer]);

  const openStatusHistoryModal = async (shipRef, shipRows) => {
    if (!shipRows || shipRows.length === 0) return;
    const firstRow = shipRows[0];
    setStatusHistoryTarget({ shipRef, row: firstRow, rows: shipRows });
    setIsLoadingStatusHistory(true);
    setStatusHistoryOpen(true);

    const resolveUserName = (rawVal, defaultFallback = '') => {
      if (!rawVal) return defaultFallback || currentUserName;
      const str = String(rawVal).trim();
      const isGuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str);
      if (!isGuid) return str;

      // Check current user ID match
      const myId = user?.id || user?.userId || user?.sub || user?.profileId;
      if (myId && String(myId).toLowerCase() === str.toLowerCase()) {
        return currentUserName;
      }

      // Check operation creator
      if (firstRow?._createdByName && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(firstRow._createdByName)) {
        return firstRow._createdByName;
      }

      if (firstRow?.oper && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(firstRow.oper)) {
        return firstRow.oper;
      }

      if (defaultFallback && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(defaultFallback)) {
        return defaultFallback;
      }

      return currentUserName || 'Operations Team';
    };

    const events = [];

    // 1. Current / Delivered event
    if (firstRow.deliveredAtUtc || firstRow.deliveredAt || firstRow.status === 'Delivered') {
      events.push({
        id: 'delivered',
        type: 'Delivered',
        status: 'Delivered',
        title: lang === 'ar' ? 'تم التسليم (Delivered)' : 'Marked as Delivered',
        userName: resolveUserName(firstRow.deliveredByName || firstRow.deliveredBy, firstRow._createdByName),
        timestamp: firstRow.deliveredAtUtc || firstRow.deliveredAt,
        color: 'emerald',
      });
    }

    // 2. Reopened event if exists
    if (firstRow.reopenedAtUtc || firstRow.reopenedAt || firstRow.reopenReason) {
      events.push({
        id: 'reopened',
        type: 'Reopened',
        status: 'Open',
        title: lang === 'ar' ? 'إعادة فتح العملية (Reopened to Open)' : 'Reopened to Open',
        userName: resolveUserName(firstRow.reopenedByName || firstRow.reopenedBy, firstRow._createdByName),
        timestamp: firstRow.reopenedAtUtc || firstRow.reopenedAt,
        reason: firstRow.reopenReason,
        color: 'amber',
      });
    }

    // 3. Created event
    events.push({
      id: 'created',
      type: 'Created',
      status: 'Open',
      title: lang === 'ar' ? 'إنشاء العملية (Created)' : 'Operation Created',
      userName: resolveUserName(firstRow._createdByName || firstRow.createdByName, firstRow.oper),
      timestamp: firstRow._createdAtUtc || firstRow.createdAtUtc,
      color: 'sky',
    });

    try {
      const opId = firstRow._operationId || firstRow.id;
      if (opId && !String(opId).includes('dummy') && !String(opId).startsWith('imp_') && !String(opId).startsWith('exp_')) {
        const audits = await getOperationStatusAudits(opId);
        if (Array.isArray(audits) && audits.length > 0) {
          const auditEvents = audits.map((a, idx) => ({
            id: a.id || `audit_${idx}`,
            type: a.afterStatus === 'Delivered' ? 'Delivered' : (a.afterStatus === 'Open' && a.beforeStatus === 'Delivered' ? 'Reopened' : 'StatusChange'),
            status: a.afterStatus,
            beforeStatus: a.beforeStatus,
            title: a.afterStatus === 'Delivered'
              ? (lang === 'ar' ? 'تم التسليم (Delivered)' : 'Marked as Delivered')
              : (a.afterStatus === 'Open' && a.beforeStatus === 'Delivered'
                ? (lang === 'ar' ? 'إعادة فتح العملية (Reopened to Open)' : 'Reopened to Open')
                : (lang === 'ar' ? `تغيير الحالة إلى ${a.afterStatus}` : `Status changed to ${a.afterStatus}`)),
            userName: resolveUserName(a.userName || a.userId, firstRow._createdByName),
            timestamp: a.atUtc,
            reason: a.reason || (a.afterStatus === 'Open' ? firstRow.reopenReason : null),
            color: a.afterStatus === 'Delivered' ? 'emerald' : 'amber',
          }));

          const hasCreated = auditEvents.some((e) => e.type === 'Created');
          if (!hasCreated) {
            const cr = events.find((e) => e.type === 'Created');
            if (cr) auditEvents.push(cr);
          }
          auditEvents.sort((a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0));
          setStatusHistoryList(auditEvents);
          setIsLoadingStatusHistory(false);
          return;
        }
      }
    } catch (err) {
      console.warn('Could not fetch backend audit logs, using row events:', err);
    }

    events.sort((a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0));
    setStatusHistoryList(events);
    setIsLoadingStatusHistory(false);
  };

  // Helper to open Status History modal for a raw Operation object (from Delivered or Deleted archives)
  const openStatusHistoryForOp = (op) => {
    if (!op) return;
    const isImport = op.operationType === 'Import' || op.operationType === 1;
    const refNum = isImport ? op.importDetails?.mblNumber : op.exportDetails?.bookingNumber;
    const fakeRow = {
      _operationId: op.id,
      id: op.id,
      shipNo: op.shipmentNumber,
      client: op.clientName,
      status: op.status || (currentDir === 'Deleted' ? 'Deleted' : 'Delivered'),
      deliveredAtUtc: op.deliveredAtUtc,
      deliveredByName: op.deliveredByName,
      reopenedAtUtc: op.reopenedAtUtc,
      reopenedByName: op.reopenedByName,
      reopenReason: op.reopenReason,
      createdAtUtc: op.createdAtUtc,
      _createdAtUtc: op.createdAtUtc,
      _createdByName: op.createdByName,
      oper: op.createdByName,
    };
    openStatusHistoryModal(op.shipmentNumber || refNum || op.id, [fakeRow]);
  };

  // Unified tab switcher that resets active search term when switching views and enables 0ms instant switch

  return {
    isLoadingStatusHistory,
    openStatusHistoryForOp,
    openStatusHistoryModal,
    setStatusHistoryOpen,
    statusHistoryList,
    statusHistoryOpen,
    statusHistoryTarget,
  };
}
