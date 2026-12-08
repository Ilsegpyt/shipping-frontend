import { useState, useEffect, useRef } from 'react';
import { mapBackendOperationsToFrontend } from '../../../operationsAdapter';
import { extractErrorMessage } from '../../../OceanTransportDashboard';
import { getOperationById, lockOperation, unlockOperation, takeOverOperation } from '../../../../../../../services/operationsService';
import { isLockActive } from '../dateTimeUtils';
import { containerNumberMessage, emptiedColumns, isValidContainerNumber } from '../../../fclRules';

export default function useShipmentEditLock({
  editingShipments,
}) {
  const editingShipmentOpIdsRef = useRef({});
  const [availableDrafts, setAvailableDrafts] = useState({});
  const [checkingLock, setCheckingLock] = useState({});
  const [openingEdit, setOpeningEdit] = useState({});
  const [conflictModal, setConflictModal] = useState({
    isOpen: false,
    shipRef: '',
    shipRows: [],
    freshRows: null,
    errMsg: '',
    opId: null,
    conflictType: 'TIMEOUT',
    lockerName: '',
  });
  const [isRetryingSave, setIsRetryingSave] = useState(false);

  // Tab Close / Pagehide keepalive beacon to immediately release lock (Case 3)
  useEffect(() => {
    const handleUnload = () => {
      const activeOpIds = Object.values(editingShipmentOpIdsRef.current || {});
      if (activeOpIds.length === 0) return;

      const accessToken = localStorage.getItem('accessToken');
      const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '');

      for (const opId of activeOpIds) {
        try {
          fetch(`${API_BASE_URL}/api/operations/${opId}/unlock`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
            },
            body: JSON.stringify({ force: false }),
            keepalive: true,
          });
        } catch {
          // ignore keepalive beacon errors during unload
        }
      }
    };

    window.addEventListener('pagehide', handleUnload);
    window.addEventListener('beforeunload', handleUnload);

    return () => {
      window.removeEventListener('pagehide', handleUnload);
      window.removeEventListener('beforeunload', handleUnload);
    };
  }, []);

  // Heartbeat every 3.5 minutes to maintain active editing lock while user is typing (Case 6)
  useEffect(() => {
    const interval = setInterval(() => {
      const activeShipRefs = Object.keys(editingShipments).filter((k) => editingShipments[k]);
      if (activeShipRefs.length === 0) return;

      activeShipRefs.forEach((shipRef) => {
        const opId = editingShipmentOpIdsRef.current[shipRef];
        if (opId) {
          lockOperation(opId).catch((err) => {
            console.warn(`Heartbeat lock renewal failed for ${opId}:`, err);
          });
        }
      });
    }, 210000); // 3.5 minutes

    return () => clearInterval(interval);
  }, [editingShipments]);

  return {
    availableDrafts,
    checkingLock,
    conflictModal,
    editingShipmentOpIdsRef,
    isRetryingSave,
    openingEdit,
    setAvailableDrafts,
    setCheckingLock,
    setConflictModal,
    setIsRetryingSave,
    setOpeningEdit,
  };
}

// Plain handlers (no React hooks inside): created on every render after the values they read are declared.
export function createShipmentEditLockActions({
  clearTabPagesCache,
  conflictModal,
  copyShipmentRowsToClipboard,
  currentDir,
  currentUserName,
  editingShipmentOpIdsRef,
  fetchServerPage,
  filters,
  isServerSide,
  lang,
  notify,
  onRestoreShipment,
  onSaveShipment,
  page,
  pendingScrollRef,
  searchTerm,
  setAvailableDrafts,
  setCheckingLock,
  setConflictModal,
  setEditingShipments,
  setHighlightedShipRef,
  setIsRetryingSave,
  setOpeningEdit,
  setSavingShipments,
  setServerPageRows,
  setShipmentErrors,
  setShipmentSnapshots,
  shipmentSnapshots,
  user,
}) {
  const hasShipmentEdits = (currentRows, snapshotRows) => {
    if (!currentRows || !snapshotRows) return false;
    if (currentRows.length !== snapshotRows.length) return true;

    const editableKeys = [
      'shipNo', 'vol', 'cert', 'client', 'bl', 'booking', 'line', 'dest', 'pod', 'pol', 'pow', 'terminal', 'terminalId',
      'free', 'reqDate', 'reqTime', 'arrDate', 'arrTime', 'gateOut', 'gateOutT',
      'size', 'cntr', 'trucker', 'car', 'driver', 'mob', 'checkout', 'invRcv',
      'missDoc', 'missRcv', 'status', 'clrType', 'customs', 'cut', 'truckGroupId'
    ];

    for (let i = 0; i < currentRows.length; i++) {
      const cur = currentRows[i];
      const snap = snapshotRows[i];
      if (!snap) return true;

      for (const k of editableKeys) {
        const vCur = (cur[k] ?? '').toString().trim();
        const vSnap = (snap[k] ?? '').toString().trim();
        if (vCur !== vSnap) {
          return true;
        }
      }
    }
    return false;
  };

  const updateOperationRowsInTable = (opId, shipRef, freshRows) => {
    if (!freshRows || freshRows.length === 0) return;
    if (isServerSide) {
      setServerPageRows((prev) => {
        const firstIdx = prev.findIndex((r) => r._operationId === opId || r._ref === shipRef);
        if (firstIdx === -1) return prev;
        const oldRowsCount = prev.filter((r) => r._operationId === opId || r._ref === shipRef).length;
        const next = [...prev];
        next.splice(firstIdx, oldRowsCount, ...freshRows);
        return next;
      });
    }
    if (onRestoreShipment) {
      onRestoreShipment(currentDir, shipRef, freshRows);
    }
  };

  const startEditingShipment = async (shipRef, shipRows, isAlreadyLocked = false) => {
    if (!shipRows || shipRows.length === 0) return;
    if (shipRows[0]?.status === 'Delivered') {
      notify(
        lang === 'ar'
          ? 'العملية مُسلّمة (Delivered). لإجراء تعديلات عليها، يجب تغيير الحالة إلى Open أو إعادة فتحها أولاً.'
          : 'Delivered operations cannot be edited. Please reopen first.',
        'warning'
      );
      return;
    }

    const firstRow = shipRows[0];
    const opId = firstRow?._operationId;
    const currentUserId = user?.id || user?.userId;
    let targetRows = shipRows;

    // Check if locked by another user (Action Gate - Case 1 & Case 7)
    if (!isAlreadyLocked && opId) {
      if (
        firstRow._lockedByUserId &&
        String(firstRow._lockedByUserId).toLowerCase() !== String(currentUserId).toLowerCase() &&
        isLockActive(firstRow._lockedAtUtc, 10)
      ) {
        notify(
          lang === 'ar'
            ? `الشحنة قيد التعديل حالياً بواسطة (${firstRow._lockedByName || 'موظف آخر'}). لا يمكن تعديلها في نفس الوقت.`
            : `Shipment is currently locked by (${firstRow._lockedByName || 'another user'}). Concurrent editing is prevented.`,
          'warning'
        );
        return;
      }

      setOpeningEdit((prev) => ({ ...prev, [shipRef]: true }));

      try {
        await lockOperation(opId);
        editingShipmentOpIdsRef.current[shipRef] = opId;
        firstRow._lockedByUserId = currentUserId;
        firstRow._lockedByName = currentUserName;
        firstRow._lockedAtUtc = new Date().toISOString();

        // Fetch latest saved data from the database so the user edits the freshest state
        try {
          const freshOp = await getOperationById(opId);
          if (freshOp) {
            const { entry: mapped } = mapBackendOperationsToFrontend([freshOp]);
            const freshRows = mapped[currentDir] || [];
            if (freshRows.length > 0) {
              targetRows = freshRows;
              targetRows.forEach((r) => {
                r._lockedByUserId = currentUserId;
                r._lockedByName = currentUserName;
                r._lockedAtUtc = new Date().toISOString();
              });
              updateOperationRowsInTable(opId, shipRef, targetRows);
            }
          }
        } catch (fetchErr) {
          console.warn('Could not fetch fresh operation data on startEdit, continuing with current rows:', fetchErr);
        }
      } catch (err) {
        const errMsg = extractErrorMessage(err);
        const lockerName = err.response?.data?.lockedByName || err.response?.data?.error || errMsg;
        notify(
          lang === 'ar'
            ? `تعذر فتح التعديل: الشحنة قيد التعديل حالياً بواسطة (${lockerName}).`
            : `Cannot edit: shipment is currently being edited by (${lockerName}).`,
          'warning'
        );
        if (isServerSide) {
          fetchServerPage(page, searchTerm, filters, currentDir, true);
        }
        return;
      } finally {
        setOpeningEdit((prev) => {
          const next = { ...prev };
          delete next[shipRef];
          return next;
        });
      }
    } else if (opId) {
      editingShipmentOpIdsRef.current[shipRef] = opId;
    }

    // Check if an unsaved local draft exists for this shipment (only if it has real differences)
    try {
      const draftKey = `ocean_draft_${shipRef}`;
      const savedRaw = localStorage.getItem(draftKey);
      if (savedRaw) {
        const parsed = JSON.parse(savedRaw);
        if (parsed?.rows && hasShipmentEdits(parsed.rows, targetRows)) {
          setAvailableDrafts((prev) => ({ ...prev, [shipRef]: true }));
        } else {
          // If draft has no real changes compared to current data, clean it up!
          localStorage.removeItem(draftKey);
          setAvailableDrafts((prev) => {
            const next = { ...prev };
            delete next[shipRef];
            return next;
          });
        }
      }
    } catch {
      // ignore localStorage errors
    }

    setShipmentSnapshots((prev) => ({
      ...prev,
      [shipRef]: targetRows.map((r) => ({ ...r })),
    }));
    setShipmentErrors((prev) => {
      const next = { ...prev };
      delete next[shipRef];
      return next;
    });
    setEditingShipments((prev) => ({ ...prev, [shipRef]: true }));
  };

  const cancelEditingShipment = async (shipRef) => {
    const opId = editingShipmentOpIdsRef.current[shipRef] || shipmentSnapshots[shipRef]?.[0]?._operationId;
    if (opId) {
      try {
        await unlockOperation(opId);
      } catch (e) {
        console.warn('Unlock on cancel failed:', e);
      }
      delete editingShipmentOpIdsRef.current[shipRef];
    }

    // Restore table row to true server data (including colleague's latest saved edits)
    if (opId) {
      try {
        const freshOp = await getOperationById(opId);
        if (freshOp) {
          const { entry: mapped } = mapBackendOperationsToFrontend([freshOp]);
          const freshRows = mapped[currentDir] || [];
          if (freshRows.length > 0) {
            updateOperationRowsInTable(opId, shipRef, freshRows);
          }
        }
      } catch (err) {
        console.warn('Could not fetch fresh operation data on cancel, restoring snapshot:', err);
        const snapshot = shipmentSnapshots[shipRef];
        if (snapshot) {
          updateOperationRowsInTable(opId, shipRef, snapshot);
        }
      }
    } else {
      const snapshot = shipmentSnapshots[shipRef];
      if (snapshot) {
        updateOperationRowsInTable(opId, shipRef, snapshot);
      }
    }

    setEditingShipments((prev) => {
      const next = { ...prev };
      delete next[shipRef];
      return next;
    });
    setShipmentSnapshots((prev) => {
      const next = { ...prev };
      delete next[shipRef];
      return next;
    });
    setShipmentErrors((prev) => {
      const next = { ...prev };
      delete next[shipRef];
      return next;
    });
  };

  const handleTakeOverShipment = async (shipRef, shipRows) => {
    if (!shipRows || shipRows.length === 0) return;
    const opId = shipRows[0]?._operationId;
    if (!opId) return;

    try {
      await takeOverOperation(opId);

      let targetRows = shipRows;
      try {
        const freshOp = await getOperationById(opId);
        if (freshOp) {
          const { entry: mapped } = mapBackendOperationsToFrontend([freshOp]);
          const freshRows = mapped[currentDir] || [];
          if (freshRows.length > 0) {
            targetRows = freshRows;
            updateOperationRowsInTable(opId, shipRef, freshRows);
          }
        }
      } catch (fetchErr) {
        console.warn('Could not fetch fresh operation data on takeover:', fetchErr);
      }

      notify(
        lang === 'ar'
          ? 'تم سحب القفل بنجاح كمدير وجلب أحدث البيانات، وجاري فتح التعديل الآن'
          : 'Lock seized successfully as manager and latest data loaded. Edit mode active.',
        'success'
      );
      targetRows.forEach((r) => {
        r._lockedByUserId = user?.id || user?.userId;
        r._lockedByName = currentUserName;
        r._lockedAtUtc = new Date().toISOString();
      });
      await startEditingShipment(shipRef, targetRows, true);
    } catch (err) {
      const errMsg = extractErrorMessage(err);
      notify(errMsg, 'error');
    }
  };

  const handleCheckAndEditShipment = async (shipRef, shipRows) => {
    if (!shipRows || shipRows.length === 0) return;
    const firstRow = shipRows[0];
    const opId = firstRow?._operationId;
    if (!opId) return;

    const currentUserId = user?.id || user?.userId;
    setCheckingLock((prev) => ({ ...prev, [shipRef]: true }));

    try {
      // 1. Acquire lock on server
      await lockOperation(opId);

      // 2. Fetch the latest saved data from the database so User A's changes appear immediately
      let targetRows = shipRows;
      try {
        const freshOp = await getOperationById(opId);
        if (freshOp) {
          const { entry: mapped } = mapBackendOperationsToFrontend([freshOp]);
          const freshRows = mapped[currentDir] || [];
          if (freshRows.length > 0) {
            targetRows = freshRows;
            updateOperationRowsInTable(opId, shipRef, freshRows);
          }
        }
      } catch (fetchErr) {
        console.warn('Could not fetch fresh operation data, continuing with current rows:', fetchErr);
      }

      // 3. Mark lock as held by current user
      editingShipmentOpIdsRef.current[shipRef] = opId;
      targetRows.forEach((r) => {
        r._lockedByUserId = currentUserId;
        r._lockedByName = currentUserName;
        r._lockedAtUtc = new Date().toISOString();
      });

      notify(
        lang === 'ar'
          ? 'تم تحرير الشحنة وجلب أحدث التعديلات بنجاح! وضع التعديل متاح الآن.'
          : 'Lock acquired and latest data loaded! Edit mode active.',
        'success'
      );

      // 4. Start editing the fresh rows
      await startEditingShipment(shipRef, targetRows, true);
    } catch (err) {
      const errMsg = extractErrorMessage(err);
      const lockerName = err.response?.data?.lockedByName || err.response?.data?.error || errMsg;
      notify(
        lang === 'ar'
          ? `الشحنة ما زالت قيد التعديل حالياً بواسطة (${lockerName}).`
          : `Shipment is still being edited by (${lockerName}).`,
        'warning'
      );
      if (err.response?.data?.lockedByName) {
        shipRows.forEach((r) => {
          r._lockedByName = err.response.data.lockedByName;
        });
      }
    } finally {
      setCheckingLock((prev) => ({ ...prev, [shipRef]: false }));
    }
  };

  const handleSaveShipmentAction = async (shipRef, shipRows) => {
    if (!shipRows || shipRows.length === 0) return;

    const originalRow = (row) =>
      (shipmentSnapshots[shipRef] || []).find((s) => s._rowId === row._rowId);

    // Same rule as the backend: a new or changed number must be valid, an untouched old one does not block saving.
    for (let i = 0; i < shipRows.length; i++) {
      const r = shipRows[i];
      const isChanged = String(r.cntr ?? '').trim() !== String(originalRow(r)?.cntr ?? '').trim();
      if (isChanged && !isValidContainerNumber(r.cntr)) {
        const message = containerNumberMessage(lang, lang === 'ar' ? `الحاوية #${i + 1}` : `container #${i + 1}`);
        setShipmentErrors((prev) => ({ ...prev, [shipRef]: message }));
        notify(message, 'error');
        return;
      }
    }

    setSavingShipments((prev) => ({ ...prev, [shipRef]: true }));
    setShipmentErrors((prev) => {
      const next = { ...prev };
      delete next[shipRef];
      return next;
    });

    const firstRow = shipRows[0];
    const opId = firstRow?._operationId;
    const currentUserId = user?.id || user?.userId;

    if (opId) {
      try {
        // Pre-save Concurrency & Stale Check: Fetch latest operation from server to verify lock & state
        const freshOp = await getOperationById(opId);
        if (freshOp) {
          const { entry: mapped } = mapBackendOperationsToFrontend([freshOp]);
          const freshRows = mapped[currentDir] || [];

          // Case A: Is the operation actively locked by another user?
          const isLockedByOther =
            freshOp.lockedByUserId &&
            String(freshOp.lockedByUserId).toLowerCase() !== String(currentUserId).toLowerCase() &&
            isLockActive(freshOp.lockedAtUtc, 10);

          if (isLockedByOther) {
            const lockerName = freshOp.lockedByName || 'موظف آخر';
            try {
              localStorage.setItem(
                `ocean_draft_${shipRef}`,
                JSON.stringify({
                  shipRef,
                  dir: currentDir,
                  savedAt: new Date().toISOString(),
                  rows: shipRows,
                })
              );
              setAvailableDrafts((prev) => ({ ...prev, [shipRef]: true }));
            } catch {
              /* draft not saved (localStorage full or unavailable): ignored on purpose */
            }

            setConflictModal({
              isOpen: true,
              shipRef,
              shipRows,
              freshRows,
              errMsg: lang === 'ar'
                ? `الشحنة قيد التعديل حالياً بواسطة (${lockerName}). لا يمكن الحفظ في نفس الوقت.`
                : `Shipment is currently locked by (${lockerName}). Concurrent save prevented.`,
              opId,
              conflictType: 'LOCKED_BY_OTHER',
              lockerName,
            });
            setSavingShipments((prev) => ({ ...prev, [shipRef]: false }));
            return;
          }

          // Case B: Did another user modify and save this shipment while current user was away?
          const snapshot = shipmentSnapshots[shipRef];
          if (snapshot && freshRows.length > 0 && hasShipmentEdits(freshRows, snapshot)) {
            try {
              localStorage.setItem(
                `ocean_draft_${shipRef}`,
                JSON.stringify({
                  shipRef,
                  dir: currentDir,
                  savedAt: new Date().toISOString(),
                  rows: shipRows,
                })
              );
              setAvailableDrafts((prev) => ({ ...prev, [shipRef]: true }));
            } catch {
              /* draft not saved (localStorage full or unavailable): ignored on purpose */
            }

            setConflictModal({
              isOpen: true,
              shipRef,
              shipRows,
              freshRows,
              errMsg: lang === 'ar'
                ? 'قام موظف آخر بتعديل وحفظ هذه الشحنة أثناء غيابك. تم إيقاف الحفظ لحماية البيانات.'
                : 'Another user modified and saved this shipment while you were away. Save stopped to prevent overwriting.',
              opId,
              conflictType: 'MODIFIED_BY_OTHER',
              lockerName: freshOp.lockedByName || '',
            });
            setSavingShipments((prev) => ({ ...prev, [shipRef]: false }));
            return;
          }

          // Case C: Nobody modified it in your absence! Ensure lock is active before saving
          try {
            await lockOperation(opId);
            editingShipmentOpIdsRef.current[shipRef] = opId;
          } catch (lockErr) {
            console.warn('Auto-renew lock before save note:', lockErr);
          }
        }
      } catch (checkErr) {
        console.warn('Pre-save concurrency check network fallback:', checkErr);
      }
    }

    try {
      if (onSaveShipment) {
        const rowsToSave = shipRows.map((r) => ({ ...r, _emptied: emptiedColumns(r, originalRow(r)) }));
        const success = await onSaveShipment(currentDir, shipRef, rowsToSave);
        if (success) {
          try {
            localStorage.removeItem(`ocean_draft_${shipRef}`);
            setAvailableDrafts((prev) => {
              const next = { ...prev };
              delete next[shipRef];
              return next;
            });
          } catch {
            // ignore
          }
          delete editingShipmentOpIdsRef.current[shipRef];
          clearTabPagesCache();
          if (isServerSide) {
            fetchServerPage(page, searchTerm, filters, currentDir);
          }
          pendingScrollRef.current = shipRef;
          setHighlightedShipRef(shipRef);
          setEditingShipments((prev) => {
            const next = { ...prev };
            delete next[shipRef];
            return next;
          });
          setShipmentSnapshots((prev) => {
            const next = { ...prev };
            delete next[shipRef];
            return next;
          });
          setShipmentErrors((prev) => {
            const next = { ...prev };
            delete next[shipRef];
            return next;
          });
        } else {
          setShipmentErrors((prev) => ({
            ...prev,
            [shipRef]:
              lang === 'ar'
                ? 'تعذر الحفظ (تأكد من تسجيل العملية في قاعدة البيانات)'
                : 'Failed to save shipment',
          }));
        }
      }
    } catch (err) {
      const errMsg = extractErrorMessage(err);
      const isLockConflict =
        err?.response?.status === 409 ||
        errMsg.includes('locked by') ||
        errMsg.includes('قيد التعديل') ||
        errMsg.includes('القفل');

      if (isLockConflict) {
        // Safe Recovery Modal: Save local draft ONLY if actual edits were made!
        const snapshot = shipmentSnapshots[shipRef];
        const isDirty = hasShipmentEdits(shipRows, snapshot);

        if (isDirty) {
          try {
            const draftKey = `ocean_draft_${shipRef}`;
            localStorage.setItem(
              draftKey,
              JSON.stringify({
                shipRef,
                dir: currentDir,
                savedAt: new Date().toISOString(),
                rows: shipRows,
              })
            );
            setAvailableDrafts((prev) => ({ ...prev, [shipRef]: true }));
          } catch (e) {
            console.warn('Failed to save draft to localStorage:', e);
          }
        }

        setConflictModal({
          isOpen: true,
          shipRef,
          shipRows,
          freshRows: null,
          errMsg,
          opId: editingShipmentOpIdsRef.current[shipRef] || shipRows[0]?._operationId,
          conflictType: 'LOCKED_BY_OTHER',
          lockerName: '',
        });
      } else {
        setShipmentErrors((prev) => ({ ...prev, [shipRef]: errMsg }));
        notify(errMsg, 'error');
      }
    } finally {
      setSavingShipments((prev) => ({ ...prev, [shipRef]: false }));
    }
  };

  const handleRestoreDraft = (shipRef) => {
    try {
      const draftKey = `ocean_draft_${shipRef}`;
      const savedRaw = localStorage.getItem(draftKey);
      if (!savedRaw) return;
      const parsed = JSON.parse(savedRaw);
      const draftRows = parsed.rows || [];
      if (draftRows.length === 0) return;

      if (isServerSide) {
        setServerPageRows((prev) =>
          prev.map((r) => {
            const match = draftRows.find(
              (dr) =>
                (dr._rowId && dr._rowId === r._rowId) ||
                (dr._containerId && dr._containerId === r._containerId) ||
                (dr.cntr && r.cntr && dr.cntr === r.cntr)
            );
            return match ? { ...r, ...match } : r;
          })
        );
      }
      if (onRestoreShipment) {
        onRestoreShipment(currentDir, shipRef, draftRows);
      }
      notify(
        lang === 'ar'
          ? 'تم استرجاع المسودة المحفوظة بنجاح إلى حقول الشحنة!'
          : 'Saved draft restored successfully into shipment fields!',
        'success'
      );
      setAvailableDrafts((prev) => {
        const next = { ...prev };
        delete next[shipRef];
        return next;
      });
    } catch (e) {
      console.error('Failed to restore draft:', e);
      notify(lang === 'ar' ? 'تعذر استرجاع المسودة' : 'Failed to restore draft', 'error');
    }
  };

  const handleDiscardDraft = (shipRef) => {
    try {
      localStorage.removeItem(`ocean_draft_${shipRef}`);
      setAvailableDrafts((prev) => {
        const next = { ...prev };
        delete next[shipRef];
        return next;
      });
      notify(
        lang === 'ar' ? 'تم تجاهل المسودة وحذفها بنجاح' : 'Draft discarded successfully',
        'info'
      );
    } catch (e) {
      console.error('Failed to discard draft:', e);
    }
  };

  const handleRetryLockAndSave = async () => {
    const { shipRef, shipRows, opId } = conflictModal;
    if (!shipRef || !shipRows) return;
    setIsRetryingSave(true);
    try {
      if (opId) {
        await lockOperation(opId);
        editingShipmentOpIdsRef.current[shipRef] = opId;
      }
      setConflictModal((prev) => ({ ...prev, isOpen: false }));
      notify(
        lang === 'ar' ? 'تم تجديد القفل بنجاح، جاري الحفظ...' : 'Lock renewed successfully, saving...',
        'info'
      );
      await handleSaveShipmentAction(shipRef, shipRows);
    } catch (err) {
      const errMsg = extractErrorMessage(err);
      notify(
        lang === 'ar'
          ? `تعذر تجديد القفل: ${errMsg}`
          : `Could not renew lock: ${errMsg}`,
        'error'
      );
    } finally {
      setIsRetryingSave(false);
    }
  };


  const handleCopyConflictData = async () => {
    const { shipRows, shipRef } = conflictModal;
    await copyShipmentRowsToClipboard(shipRows, shipRef, currentDir);
  };

  const handleDiscardConflictAndRefresh = () => {
    const { shipRef, shipRows, errMsg, opId, freshRows, conflictType, lockerName: modalLocker } = conflictModal;
    setConflictModal((prev) => ({ ...prev, isOpen: false }));

    if (!shipRef) return;

    // Extract the locker name from error message if available
    let lockerName = modalLocker || '';
    if (!lockerName && errMsg) {
      const matchBy = errMsg.match(/locked by ([^.]+)/i) || errMsg.match(/بواسطة \(([^)]+)\)/);
      if (matchBy && matchBy[1]) {
        lockerName = matchBy[1].trim();
      }
    }
    if (!lockerName && shipRows && shipRows[0]?._lockedByName) {
      lockerName = shipRows[0]._lockedByName;
    }
    if (!lockerName) lockerName = lang === 'ar' ? 'مستخدم آخر' : 'another user';

    // 1. Instantly exit edit mode locally
    delete editingShipmentOpIdsRef.current[shipRef];
    setEditingShipments((prev) => {
      const next = { ...prev };
      delete next[shipRef];
      return next;
    });
    setShipmentErrors((prev) => {
      const next = { ...prev };
      delete next[shipRef];
      return next;
    });
    setShipmentSnapshots((prev) => {
      const next = { ...prev };
      delete next[shipRef];
      return next;
    });

    // 2. If fresh rows from server are available (colleague modified or holds lock), render them!
    if (freshRows && freshRows.length > 0) {
      updateOperationRowsInTable(opId, shipRef, freshRows);
    } else {
      const snapshot = shipmentSnapshots[shipRef];
      if (snapshot && onRestoreShipment) {
        onRestoreShipment(currentDir, shipRef, snapshot);
      }
    }

    // 3. Update the lock badge in-place in memory if locked by another user
    if (conflictType === 'LOCKED_BY_OTHER') {
      const nowUtc = new Date().toISOString();
      if (shipRows) {
        shipRows.forEach((r) => {
          r._lockedByName = lockerName;
          r._lockedByUserId = 'other_user_locked';
          r._lockedAtUtc = nowUtc;
        });
      }

      if (isServerSide) {
        setServerPageRows((prev) =>
          prev.map((r) =>
            (r._operationId === opId || r._ref === shipRef)
              ? {
                ...r,
                _lockedByName: lockerName,
                _lockedByUserId: 'other_user_locked',
                _lockedAtUtc: nowUtc,
              }
              : r
          )
        );
      }
    }
  };

  return {
    cancelEditingShipment,
    handleCheckAndEditShipment,
    handleCopyConflictData,
    handleDiscardConflictAndRefresh,
    handleDiscardDraft,
    handleRestoreDraft,
    handleRetryLockAndSave,
    handleSaveShipmentAction,
    handleTakeOverShipment,
    startEditingShipment,
  };
}
