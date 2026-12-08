import { useState } from 'react';
import { is20Container, PAIR_MERGE_COLS } from '../../../constants';

export default function usePairMerge() {
  const [pairPromptModal, setPairPromptModal] = useState(null);

  return {
    pairPromptModal,
    setPairPromptModal,
  };
}

// truckGroupId is the saved merge decision: the same value on both containers = merged, own id = kept separate.
const ownGroupId = (r) => r._containerId || r._rowId;

// Plain handlers (no React hooks inside): created on every render after the values they read are declared.
export function createPairMergeActions({
  activeExportRows,
  activeImportRows,
  currentDir,
  isServerSide,
  lang,
  lookups,
  notify,
  onUpdateCell,
  serverPageRows,
  setEditingShipments,
  setMergedCols,
  setPairPromptModal,
  setSelectedOps,
  setServerPageRows,
}) {
  const toggleSelectOp = (shipRef) => {
    setSelectedOps((prev) => {
      const next = new Set(prev);
      if (next.has(shipRef)) next.delete(shipRef);
      else next.add(shipRef);
      return next;
    });
  };

  const toggleUnmerge = (shipRef, colKey) => {
    setMergedCols((prev) => ({
      ...prev,
      [`${shipRef}_${colKey}`]: !prev[`${shipRef}_${colKey}`],
    }));
  };

  const handleMergePair = (shipRef, rowId1, rowId2) => {
    const updater = (prev) => {
      const idx1 = prev.findIndex((r) => r._rowId === rowId1 || r._containerId === rowId1);
      const idx2 = prev.findIndex((r) => r._rowId === rowId2 || r._containerId === rowId2);
      if (idx1 === -1 || idx2 === -1) return prev;

      let list = [...prev];
      if (Math.abs(idx1 - idx2) > 1) {
        const [row2Item] = list.splice(idx2, 1);
        const newTargetIdx = idx2 < idx1 ? idx1 : idx1 + 1;
        list.splice(newTargetIdx, 0, row2Item);
      }

      const r1 = list.find((r) => r._rowId === rowId1 || r._containerId === rowId1);
      const r2 = list.find((r) => r._rowId === rowId2 || r._containerId === rowId2);
      if (!r1 || !r2) return prev;
      const groupId = ownGroupId(r1);

      const sharedData = {};
      PAIR_MERGE_COLS.forEach((k) => {
        const v1 = r1[k];
        const v2 = r2[k];
        if (v1 !== undefined && v1 !== null && v1 !== '' && (!Array.isArray(v1) || v1.length > 0)) {
          sharedData[k] = v1;
        } else if (v2 !== undefined && v2 !== null && v2 !== '' && (!Array.isArray(v2) || v2.length > 0)) {
          sharedData[k] = v2;
        } else {
          sharedData[k] = v1 ?? '';
        }
      });

      ['carId', 'driverId', 'truckerId', 'transporterId'].forEach((idKey) => {
        sharedData[idKey] = r1[idKey] || r2[idKey] || null;
      });

      return list.map((r) => {
        if (r._rowId === rowId1 || r._containerId === rowId1 || r._rowId === rowId2 || r._containerId === rowId2) {
          return {
            ...r,
            ...sharedData,
            _pairId: groupId,
            truckGroupId: groupId,
          };
        }
        // A container left over from an earlier group must not join the new pair
        if (r.truckGroupId === groupId) {
          return { ...r, truckGroupId: ownGroupId(r) };
        }
        return r;
      });
    };

    if (isServerSide) {
      setServerPageRows(updater);
    }
    setEditingShipments((prev) => ({ ...prev, [shipRef]: true }));

    notify(
      lang === 'ar'
        ? 'تم دمج الحاويتين بنجاح على نفس الشاحنة (2×20\')'
        : '2x20\' containers merged successfully on the same truck',
      'success'
    );
  };

  const handleUnmergePair = (shipRef, pairId) => {
    if (!pairId) return;

    const unmergeUpdater = (prev) =>
      prev.map((r) => {
        if (r._pairId === pairId) {
          return {
            ...r,
            _pairId: null,
            truckGroupId: ownGroupId(r),
            _carChanged: false,
          };
        }
        return r;
      });

    if (isServerSide) {
      setServerPageRows(unmergeUpdater);
    }

    notify(
      lang === 'ar' ? 'تم فك دمج الحاويتين' : 'Containers unmerged',
      'info'
    );
  };

  const checkDuplicateCarOn20 = (carVal, rowId) => {
    const clean = String(carVal || '').trim();
    if (clean.length < 2) return;

    const currentRows = isServerSide ? serverPageRows : (currentDir === 'Export' ? activeExportRows : activeImportRows);
    const targetRow = currentRows.find((r) => r._rowId === rowId || r._containerId === rowId);
    if (!targetRow || !is20Container(targetRow.size) || targetRow._pairId) return;

    const shipRef = targetRow._ref;
    const shipRows = currentRows.filter((r) => r._ref === shipRef);

    const match = shipRows.find(
      (r) =>
        (r._rowId !== rowId && r._containerId !== rowId) &&
        is20Container(r.size) &&
        !r._pairId &&
        // Already kept separate: ask again only after the car was changed
        (targetRow._carChanged || !targetRow.truckGroupId || !r.truckGroupId) &&
        String(r.car || '').trim().toLowerCase() === clean.toLowerCase()
    );

    if (match) {
      // Separate unless the user accepts: handleMergePair overrides this
      [match, targetRow].forEach((r) => onUpdateCell(currentDir, r._rowId, 'truckGroupId', ownGroupId(r)));
      onUpdateCell(currentDir, targetRow._rowId, '_carChanged', false);
      setPairPromptModal({
        shipRef,
        row1: match,
        row2: targetRow,
        carNo: clean,
      });
    }
  };

  const handleMobChange = (enteredVal, rowId) => {
    if (onUpdateCell) {
      onUpdateCell(currentDir, rowId, 'mob', enteredVal);
    }
    if (lookups.drivers?.length > 0) {
      const clean = String(enteredVal).trim();
      const matched = lookups.drivers.find(
        (d) =>
          (d.mobileNumber && d.mobileNumber.trim() === clean) ||
          (d.driverNumber && d.driverNumber.trim() === clean) ||
          (clean.length >= 8 && d.mobileNumber && d.mobileNumber.includes(clean))
      );
      if (matched) {
        if (onUpdateCell) {
          onUpdateCell(currentDir, rowId, 'driver', matched.name);
          onUpdateCell(currentDir, rowId, 'driverId', matched.id);
        }
      }
    }
  };

  const handleCarChange = (enteredVal, rowId) => {
    if (onUpdateCell) {
      onUpdateCell(currentDir, rowId, 'car', enteredVal);
      onUpdateCell(currentDir, rowId, '_carChanged', true);
    }
    if (lookups.vehicles?.length > 0) {
      const clean = String(enteredVal).trim().toLowerCase();
      const matched = lookups.vehicles.find(
        (v) => v.carNumber && v.carNumber.trim().toLowerCase() === clean
      );
      if (onUpdateCell) {
        onUpdateCell(currentDir, rowId, 'carId', matched ? matched.id : null);
      }
    }
  };

  const handleDriverChange = (enteredVal, rowId) => {
    if (onUpdateCell) {
      onUpdateCell(currentDir, rowId, 'driver', enteredVal);
    }
    const clean = String(enteredVal || '').trim().toLowerCase();
    let matched = null;
    if (clean && lookups.drivers?.length > 0) {
      matched = lookups.drivers.find(
        (d) =>
          (d.name && d.name.trim().toLowerCase() === clean) ||
          (d.driverNumber && d.driverNumber.trim().toLowerCase() === clean)
      );
    }
    if (onUpdateCell) {
      onUpdateCell(currentDir, rowId, 'driverId', matched ? matched.id : null);
      if (matched?.mobileNumber) {
        onUpdateCell(currentDir, rowId, 'mob', matched.mobileNumber);
      }
    }
  };


  const handleMergedColChange = (shipRows, colKey, val) => {
    shipRows.forEach((row) => {
      onUpdateCell && onUpdateCell(currentDir, row._rowId, colKey, val);
    });
  };

  return {
    checkDuplicateCarOn20,
    handleCarChange,
    handleDriverChange,
    handleMergePair,
    handleMergedColChange,
    handleMobChange,
    handleUnmergePair,
    toggleSelectOp,
    toggleUnmerge,
  };
}
