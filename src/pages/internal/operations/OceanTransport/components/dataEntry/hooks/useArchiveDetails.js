import { useState, useRef } from 'react';
import { getOperationById } from '../../../../../../../services/operationsService';

export default function useArchiveDetails() {
  const [viewDeletedDetailOp, setViewDeletedDetailOp] = useState(null);
  const [isLoadingDeletedDetail, setIsLoadingDeletedDetail] = useState(false);
  const deletedDetailsCacheRef = useRef({});

  const [viewDeliveredDetailOp, setViewDeliveredDetailOp] = useState(null);
  const [isLoadingDeliveredDetail, setIsLoadingDeliveredDetail] = useState(false);
  const deliveredDetailsCacheRef = useRef({});

  const handleOpenDeliveredDetails = async (op) => {
    if (!op) return;
    const opId = op.id || op._operationId;

    if (deliveredDetailsCacheRef.current[opId]) {
      setViewDeliveredDetailOp(deliveredDetailsCacheRef.current[opId]);
      return;
    }

    setViewDeliveredDetailOp(op);

    const hasFullDetails = op.containers?.some(
      (c) => c.driverName || c.transporterName || (c.updates && c.updates.length > 0)
    );
    if (hasFullDetails) {
      deliveredDetailsCacheRef.current[opId] = op;
      return;
    }

    setIsLoadingDeliveredDetail(true);
    try {
      const fullOp = await getOperationById(opId);
      if (fullOp) {
        const merged = {
          ...op,
          ...fullOp,
          deliveredByName: fullOp.deliveredByName || op.deliveredByName,
          deliveredAtUtc: fullOp.deliveredAtUtc || op.deliveredAtUtc,
        };
        deliveredDetailsCacheRef.current[opId] = merged;
        setViewDeliveredDetailOp(merged);
      }
    } catch (err) {
      console.warn('Failed to fetch delivered operation full details on demand:', err);
    } finally {
      setIsLoadingDeliveredDetail(false);
    }
  };

  const handleOpenDeletedDetails = async (op) => {
    if (!op) return;
    const opId = op.id || op._operationId;

    if (deletedDetailsCacheRef.current[opId]) {
      setViewDeletedDetailOp(deletedDetailsCacheRef.current[opId]);
      return;
    }

    setViewDeletedDetailOp(op);

    const hasFullDetails = op.containers?.some(
      (c) => c.driverName || c.transporterName || (c.updates && c.updates.length > 0)
    );
    if (hasFullDetails) {
      deletedDetailsCacheRef.current[opId] = op;
      return;
    }

    setIsLoadingDeletedDetail(true);
    try {
      const fullOp = await getOperationById(opId);
      if (fullOp) {
        const merged = {
          ...op,
          ...fullOp,
          deletedByName: fullOp.deletedByName || op.deletedByName,
          deletedAtUtc: fullOp.deletedAtUtc || op.deletedAtUtc,
        };
        deletedDetailsCacheRef.current[opId] = merged;
        setViewDeletedDetailOp(merged);
      }
    } catch (err) {
      console.warn('Failed to fetch deleted operation full details on demand:', err);
    } finally {
      setIsLoadingDeletedDetail(false);
    }
  };

  return {
    handleOpenDeletedDetails,
    handleOpenDeliveredDetails,
    isLoadingDeletedDetail,
    isLoadingDeliveredDetail,
    setViewDeletedDetailOp,
    setViewDeliveredDetailOp,
    viewDeletedDetailOp,
    viewDeliveredDetailOp,
  };
}
