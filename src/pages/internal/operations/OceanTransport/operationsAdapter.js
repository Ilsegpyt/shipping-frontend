import { CONTAINER_TYPES, is20Container } from './constants';

/**
 * Normalizes any backend container type or description to the exact backend enum string
 */
export function normalizeContainerType(type) {
  if (!type) return '';
  const found = CONTAINER_TYPES.find(
    (c) => c.value.toLowerCase() === String(type).toLowerCase() ||
      c.label.toLowerCase() === String(type).toLowerCase()
  );
  if (found) return found.value;
  const s = String(type).toLowerCase().trim();
  if (!s) return '';
  if (s.includes('tank') && s.includes('20')) return 'Tank20';
  if (s.includes('tank')) return 'Tank40';
  if (s.includes('reefer') && s.includes('20')) return 'ReeferStandard20';
  if (s.includes('reefer')) return 'ReeferHigh40';
  if (s.includes('open') && s.includes('high')) return 'OpenTopHigh40';
  if (s.includes('open') && s.includes('20')) return 'OpenTop20';
  if (s.includes('open')) return 'OpenTop40';
  if (s.includes('flat') && s.includes('20')) return 'Flat20';
  if (s.includes('flat') && s.includes('high')) return 'FlatHigh40';
  if (s.includes('flat')) return 'FlatStandard40';
  if (s.includes('45')) return 'DryHigh45';
  if (s.includes('hc') || s.includes('high')) return 'DryHigh40';
  if (s.includes('20')) return 'DryStandard20';
  if (s.includes('40')) return 'DryStandard40';
  return '';
}

export function cleanDocValue(val) {
  if (!val) return '';
  const s = String(val).trim();
  if (/^[-—_.\s]+$/.test(s) || s.toLowerCase() === 'none' || s === 'لا يوجد' || s === 'مكتمل' || s === 'لايوجد' || s.toLowerCase() === 'null' || s.toLowerCase() === 'undefined') {
    return '';
  }
  return s;
}

const carKey = (c) => String(c.vehicleCarNumber || '').trim().toLowerCase();

// Merged by the user: same saved truckGroupId (ignored if the cars were changed to different ones later).
const isMergedByUser = (c1, c2) =>
  Boolean(c1.truckGroupId) &&
  c1.truckGroupId === c2.truckGroupId &&
  !(carKey(c1) && carKey(c2) && carKey(c1) !== carKey(c2));

// Keeps the saved order, only moving a merged container next to its partner (the table shows pairs as adjacent rows).
function placeMergedTogether(containers) {
  const rest = [...containers];
  const ordered = [];
  while (rest.length > 0) {
    const current = rest.shift();
    ordered.push(current);
    const partnerIdx = rest.findIndex((c) => isMergedByUser(current, c));
    if (partnerIdx !== -1) ordered.push(...rest.splice(partnerIdx, 1));
  }
  return ordered;
}

export function mapBackendOperationsToFrontend(operations = []) {
  const entry = {
    Import: [],
    Export: [],
  };

  const ships = {
    Import: {},
    Export: {},
  };

  if (!Array.isArray(operations)) {
    return { entry, ships };
  }

  // Ensure newest operations are always listed first (Page 1, Top)
  const sortedOperations = [...operations].sort((a, b) => {
    const timeA = a.createdAtUtc ? new Date(a.createdAtUtc).getTime() : 0;
    const timeB = b.createdAtUtc ? new Date(b.createdAtUtc).getTime() : 0;
    return timeB - timeA;
  });

  sortedOperations.forEach((op) => {
    const isImport = op.operationType === 'Import' || op.operationType === 0;
    const dir = isImport ? 'Import' : 'Export';
    const ref = op.id ? `OPS-${op.id.slice(0, 8).toUpperCase()}` : (op.shipmentNumber || 'OPS-UNKNOWN');

    const containers = Array.isArray(op.containers) && op.containers.length > 0
      ? placeMergedTogether(op.containers)
      : [
        // Fallback if an operation has 0 containers in the DB
        {
          id: `${op.id}_dummy_0`,
          ordinal: 1,
          containerNumber: '',
          containerType: '',
          destination: isImport ? op.importDetails?.destination || '' : '',
        },
      ];

    const rowIndices = [];

    // Calculate 20' pairs within this operation: the saved decision wins, and containers
    // without one (older data) are still paired by this browser's old pairs or the same truck.
    let savedPairs = {};
    try {
      savedPairs = JSON.parse(localStorage.getItem('ocean_container_pairs') || '{}');
    } catch (e) {}

    const pairMap = new Map();
    for (let i = 0; i < containers.length - 1; i++) {
      const c1 = containers[i];
      const c2 = containers[i + 1];
      const c1Id = c1.id || `${op.id}_${i}`;
      const c2Id = c2.id || `${op.id}_${i + 1}`;

      const isBoth20 = is20Container(c1.containerType) && is20Container(c2.containerType);
      const isSavedPair = (savedPairs[c1Id] && savedPairs[c1Id] === savedPairs[c2Id]);
      const isSameTruck = isBoth20 && (
        (carKey(c1) && carKey(c1) === carKey(c2)) ||
        (c1.vehicleId && c1.vehicleId === c2.vehicleId)
      );

      const isDecided = Boolean(c1.truckGroupId || c2.truckGroupId);
      const isPair = isDecided ? isMergedByUser(c1, c2) : (isSavedPair || isSameTruck);

      if (!pairMap.has(c1Id) && !pairMap.has(c2Id) && isPair) {
        const pId = (isDecided ? c1.truckGroupId : savedPairs[c1Id]) || `pair_${op.id}_${c1Id}_${c2Id}`;
        pairMap.set(c1Id, pId);
        pairMap.set(c2Id, pId);
        i++; // skip next since it's already paired
      }
    }

    containers.forEach((cntr, idx) => {
      const rowIdx = entry[dir].length;
      rowIndices.push(rowIdx);

      const rowId = cntr.id || `${op.id}_${idx}`;

      const baseRow = {
        _operationId: op.id,
        _lockedByUserId: op.lockedByUserId || op.LockedByUserId || null,
        _lockedByName: op.lockedByName || op.LockedByName || '',
        _lockedAtUtc: op.lockedAtUtc || op.LockedAtUtc || null,
        _containerId: cntr.id,
        _pairId: pairMap.get(rowId) || null,
        truckGroupId: cntr.truckGroupId || null,
        _ref: ref,
        _rowId: rowId,
        _ordinal: cntr.ordinal || (idx + 1),
        ordinal: cntr.ordinal || (idx + 1),
        _operationType: isImport ? 'Import' : 'Export',
        operationType: isImport ? 'Import' : 'Export',
        _createdAtUtc: op.createdAtUtc || op.CreatedAtUtc || '',
        _createdByName: op.createdByName || op.CreatedByName || '',
        createdBy: op.createdByName || op.CreatedByName || '',
        createdAt: op.createdAtUtc || op.CreatedAtUtc || '',
        created: op.createdAtUtc || op.CreatedAtUtc || '',
        shipNo: op.shipmentNumber || op.ShipmentNumber || '',
        vol: String(op.numberOfContainers || op.NumberOfContainers || containers.length),
        oper: op.createdByName || op.CreatedByName || '',
        cert: op.certificateNumber || '',
        client: op.clientName || '',
        clientId: op.clientId,
        line: op.shippingLineName || '',
        lineId: op.shippingLineId,
        dest: cntr.destination || (isImport ? op.importDetails?.destination : '') || '',
        size: normalizeContainerType(cntr.containerType),
        cntr: cntr.containerNumber || '',
        updates: Array.isArray(cntr.updates) ? cntr.updates : [],
        trucker: cntr.transporterName || '',
        truckerId: cntr.transporterId || null,
        car: cntr.vehicleCarNumber || '',
        carId: cntr.vehicleId || null,
        driver: cntr.driverName || '',
        driverId: cntr.driverId || null,
        mob: cntr.driverMobileNumber || '',
        checkout: cntr.checkOutFromThePort ? cntr.checkOutFromThePort.slice(0, 10) : '',
        invRcv: op.invoicesReceivedDate ? String(op.invoicesReceivedDate).slice(0, 10) : (op.InvoicesReceivedDate ? String(op.InvoicesReceivedDate).slice(0, 10) : ''),
        missDoc: cleanDocValue(cntr.missingDocs || cntr.MissingDocs || op.missingDocs || op.MissingDocs),
        missRcv: (cntr.missingDocsReceivedDate || cntr.MissingDocsReceivedDate) ? String(cntr.missingDocsReceivedDate || cntr.MissingDocsReceivedDate).slice(0, 10) : '',
        status: op.status || 'Open',
        source: op.source || op.Source || 'Form',
        reopenReason: op.reopenReason || op.ReopenReason || '',
        reopenedAt: op.reopenedAtUtc ? String(op.reopenedAtUtc).slice(0, 10) : (op.ReopenedAtUtc ? String(op.ReopenedAtUtc).slice(0, 10) : ''),
        reopenedAtUtc: op.reopenedAtUtc || op.ReopenedAtUtc || null,
        reopenedBy: (
          op.reopenedByName ||
          (op.reopenedByUserId && op.createdByUserId && String(op.reopenedByUserId).toLowerCase() === String(op.createdByUserId).toLowerCase() ? op.createdByName : '') ||
          op.reopenedBy ||
          op.reopenedByUserId ||
          op.ReopenedByUserId ||
          ''
        ),
        deliveredAt: op.deliveredAtUtc ? String(op.deliveredAtUtc).slice(0, 10) : (op.DeliveredAtUtc ? String(op.DeliveredAtUtc).slice(0, 10) : ''),
        deliveredAtUtc: op.deliveredAtUtc || op.DeliveredAtUtc || null,
        deliveredBy: (
          op.deliveredByName ||
          (op.deliveredByUserId && op.createdByUserId && String(op.deliveredByUserId).toLowerCase() === String(op.createdByUserId).toLowerCase() ? op.createdByName : '') ||
          op.deliveredBy ||
          op.deliveredByUserId ||
          op.DeliveredByUserId ||
          ''
        ),
        arrDate: cntr.actualArrivalDate ? String(cntr.actualArrivalDate).slice(0, 10) : '',
        arrTime: cntr.actualArrivalTime ? String(cntr.actualArrivalTime).slice(0, 5) : '',
        gateOut: cntr.gateOutDate ? String(cntr.gateOutDate).slice(0, 10) : '',
        gateOutT: cntr.gateOutTime ? String(cntr.gateOutTime).slice(0, 5) : '',
      };

      if (isImport) {
        entry.Import.push({
          ...baseRow,
          bl: op.importDetails?.mblNumber || '',
          pod: op.importDetails?.podName || '',
          podId: op.importDetails?.podId || null,
          terminal: op.importDetails?.terminalName || '',
          terminalId: op.importDetails?.terminalId || null,
          terminalCode: op.importDetails?.terminalCode || '',
          free: cntr.freeTimeTill ? String(cntr.freeTimeTill).slice(0, 10) : '',
          reqDate: op.importDetails?.requiredOffloadingDate ? String(op.importDetails.requiredOffloadingDate).slice(0, 10) : '',
          reqTime: op.importDetails?.requiredOffloadingTime ? String(op.importDetails.requiredOffloadingTime).slice(0, 5) : '',
        });
      } else {
        entry.Export.push({
          ...baseRow,
          booking: op.exportDetails?.bookingNumber || '',
          clrType: op.exportDetails?.clearanceType || 'CERT',
          customs: op.exportDetails?.customs || '',
          pol: op.exportDetails?.polName || '',
          polId: op.exportDetails?.polId || null,
          terminal: op.exportDetails?.terminalName || '',
          terminalId: op.exportDetails?.terminalId || null,
          terminalCode: op.exportDetails?.terminalCode || '',
          pod: op.exportDetails?.podName || '',
          podId: op.exportDetails?.podId || null,
          pow: op.exportDetails?.powName || '',
          powId: op.exportDetails?.powId || null,
          cut: op.exportDetails?.cutOffDate ? String(op.exportDetails.cutOffDate).slice(0, 10) : '',
          reqDate: cntr.requiredLoadingDate ? String(cntr.requiredLoadingDate).slice(0, 10) : '',
          reqTime: cntr.requiredLoadingTime ? String(cntr.requiredLoadingTime).slice(0, 5) : '',
        });
      }
    });

    ships[dir][ref] = {
      id: op.id,
      ref,
      dir,
      status: op.status || 'Open',
      day: op.createdAtUtc ? String(op.createdAtUtc).slice(0, 10) : new Date().toISOString().slice(0, 10),
      user: op.createdByName || '',
      rows: rowIndices,
      unmerged: [],
    };
  });

  return { entry, ships };
}
