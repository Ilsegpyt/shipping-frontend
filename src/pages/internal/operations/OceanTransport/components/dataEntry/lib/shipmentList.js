import { fixDate } from '../../../tptEngine';
import { normalizeContainerType } from '../../../operationsAdapter';

export const isShipmentMatch = (shipRows, target) => {
  if (!target || !shipRows || shipRows.length === 0) return false;
  const t = String(target).trim().toLowerCase();
  const tClean = t.startsWith('ops-') ? t.slice(4) : t;

  return shipRows.some((r) => {
    const ref = (r._ref || '').toLowerCase();
    const shipNo = (r.shipNo || '').toLowerCase();
    const opId = (r._operationId || '').toLowerCase();
    const bl = (r.bl || '').trim().toLowerCase();
    const booking = (r.booking || '').trim().toLowerCase();

    return (
      ref === t ||
      shipNo === t ||
      opId === t ||
      (opId && (opId.startsWith(tClean) || tClean.startsWith(opId.slice(0, 8)))) ||
      (ref && (ref.includes(tClean) || tClean.includes(ref.replace('ops-', '')))) ||
      (bl && bl === t) ||
      (booking && booking === t)
    );
  });
};

export function groupShipments({ rows }) {
  const map = new Map();
  rows.forEach((r, idx) => {
    const ref = r._ref || `OP-${r.bl || r.booking || idx}`;
    if (!map.has(ref)) {
      map.set(ref, []);
    }
    map.get(ref).push({ ...r, _originalIdx: idx });
  });
  return Array.from(map.values());
}

export function collectUniqueCreators({ deliveredOperations, deliveredRows, entry, createdBy, users, serverPageOperations, serverPageRows }) {
  const set = new Set();
  const addName = (val) => {
    if (val && typeof val === 'string') {
      const trimmed = val.trim();
      // Ignore GUIDs or empty strings
      if (trimmed && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(trimmed)) {
        set.add(trimmed);
      }
    }
  };

  // 1. From entry (Import / Export)
  Object.values(entry || {}).forEach((dirRows) => {
    if (Array.isArray(dirRows)) {
      dirRows.forEach((r) => addName(r.oper || r.createdBy || r._createdByName || r.createdByName));
    }
  });

  // 2. From serverPageRows & serverPageOperations
  (serverPageRows || []).forEach((r) => addName(r.oper || r.createdBy || r._createdByName || r.createdByName));
  (serverPageOperations || []).forEach((op) => addName(op.createdByName || op.CreatedByName));

  // 3. From deliveredRows & deliveredOperations
  (deliveredRows || []).forEach((r) => addName(r.oper || r.createdBy || r._createdByName || r.createdByName));
  (deliveredOperations || []).forEach((op) => addName(op.createdByName || op.CreatedByName || op.oper || op.createdBy));

  // 4. From lookups (if available)
  if (Array.isArray(users)) {
    users.forEach((u) => addName(u.fullName || u.name || u.userName));
  }

  if (createdBy) {
    addName(createdBy);
  }

  return Array.from(set).sort((a, b) => a.localeCompare(b));
}

export function collectUniqueInactiveAuthors({ deletedOperations, createdBy, users, serverPageOperations }) {
  const set = new Set();
  const addName = (val) => {
    if (val && typeof val === 'string') {
      const trimmed = val.trim();
      if (trimmed && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(trimmed)) {
        set.add(trimmed);
      }
    }
  };

  (serverPageOperations || []).forEach((op) =>
    addName(op.deletedByName || op.DeletedByName || op.createdByName || op.CreatedByName)
  );
  (deletedOperations || []).forEach((op) =>
    addName(op.deletedByName || op.DeletedByName || op.createdByName || op.CreatedByName)
  );
  if (Array.isArray(users)) {
    users.forEach((u) => addName(u.fullName || u.name || u.userName));
  }
  if (createdBy) {
    addName(createdBy);
  }

  return Array.from(set).sort((a, b) => a.localeCompare(b));
}

export function filterShipments({ currentDir, filters, groupedShipments, searchTerm }) {
  const q = searchTerm ? searchTerm.toLowerCase().trim() : '';

  return groupedShipments.filter((shipRows) => {
    // 1. Live text search across all identifier columns (Ctrl + K)
    if (q) {
      const matchesSearch = shipRows.some((r) => {
        const hay = [
          r.shipNo,
          r.cntr,
          r.bl,
          r.booking,
          r.client,
          r.cert,
          r.customs,
          r.line,
          r.driver,
          r.mob,
          r.car,
          r.dest,
          r.pod,
          r.pol,
          r.pow,
          r.terminal,
          r.terminalCode,
          r.trucker,
          r.status,
          r._ref,
          r.oper,
          r.createdBy,
          r._createdByName,
        ].filter(Boolean).join(' ').toLowerCase();
        return hay.includes(q);
      });
      if (!matchesSearch) return false;
    }

    // 2. Client Filter (ClientId or Client Name)
    if (filters.client) {
      const cTarget = filters.client.toLowerCase();
      const clientMatch = shipRows.some(
        (r) =>
          (r.clientId && r.clientId.toLowerCase() === cTarget) ||
          (r.client && r.client.toLowerCase() === cTarget)
      );
      if (!clientMatch) return false;
    }

    // 3. Shipping Line Filter
    if (filters.line) {
      const lTarget = filters.line.toLowerCase();
      const lineMatch = shipRows.some(
        (r) =>
          (r.shippingLineId && r.shippingLineId.toLowerCase() === lTarget) ||
          (r.line && r.line.toLowerCase() === lTarget)
      );
      if (!lineMatch) return false;
    }

    // 4. Port Filter (POL, POD, POW)
    if (filters.port) {
      const pTarget = filters.port.toLowerCase();
      const portMatch = shipRows.some(
        (r) =>
          (r.pol && r.pol.toLowerCase().includes(pTarget)) ||
          (r.pod && r.pod.toLowerCase().includes(pTarget)) ||
          (r.pow && r.pow.toLowerCase().includes(pTarget)) ||
          (r.portId && r.portId.toLowerCase() === pTarget)
      );
      if (!portMatch) return false;
    }

    // 5. Transporter Filter
    if (filters.transporter) {
      const tTarget = filters.transporter.toLowerCase();
      const truckerMatch = shipRows.some(
        (r) =>
          (r.truckerId && r.truckerId.toLowerCase() === tTarget) ||
          (r.trucker && r.trucker.toLowerCase() === tTarget)
      );
      if (!truckerMatch) return false;
    }

    // 6. Container Type Filter
    if (filters.containerType) {
      const targetType = normalizeContainerType(filters.containerType);
      const typeMatch = shipRows.some(
        (r) => normalizeContainerType(r.size) === targetType
      );
      if (!typeMatch) return false;
    }

    // 7. Destination Filter
    if (filters.destination) {
      const dTarget = filters.destination.toLowerCase();
      const destMatch = shipRows.some(
        (r) => r.dest && r.dest.toLowerCase().includes(dTarget)
      );
      if (!destMatch) return false;
    }

    // 8. Clearance Type Filter (CERT / BOSLA) - Export only
    if (currentDir === 'Export' && filters.clearanceType) {
      const clrTarget = filters.clearanceType.toUpperCase();
      const clrMatch = shipRows.some(
        (r) => (r.clrType || 'CERT').toUpperCase() === clrTarget
      );
      if (!clrMatch) return false;
    }

    // 9. Missing Docs Filter (Active missing doc = text is entered AND receive date is NOT entered yet)
    if (filters.missingDocs) {
      const isActivelyMissing = (r) => {
        const doc = String(r.missDoc || r.missingDocs || r.MissingDocs || '').trim().toLowerCase();
        const isDocEmpty = !doc || /^[-—_.\s]+$/.test(doc) || doc === 'none' || doc === 'لا يوجد' || doc === 'مكتمل' || doc === 'لايوجد' || doc === 'null' || doc === 'undefined';
        if (isDocEmpty) return false;
        // If a receive date is already recorded, the document was received and is NO LONGER missing
        const rcv = r.missRcv || r.missingDocsReceivedDate || r.MissingDocsReceivedDate;
        if (rcv && String(rcv).trim() && !/^[-—_.\s]+$/.test(String(rcv).trim())) {
          return false;
        }
        return true;
      };

      if (filters.missingDocs === 'yes') {
        const hasMissing = shipRows.some(isActivelyMissing);
        if (!hasMissing) return false;
      } else if (filters.missingDocs === 'no') {
        const allClean = shipRows.every((r) => !isActivelyMissing(r));
        if (!allClean) return false;
      }
    }

    // 10. Created By (المُدخل) Filter
    if (filters.createdBy) {
      const targetCreator = filters.createdBy.toLowerCase().trim();
      const creatorMatch = shipRows.some((r) => {
        const name = (r.oper || r.createdBy || r._createdByName || r.createdByName || '').toLowerCase().trim();
        return name === targetCreator || name.includes(targetCreator);
      });
      if (!creatorMatch) return false;
    }

    // 11. Customs (الجمارك / الساحات) Filter - Export only
    if (currentDir === 'Export' && filters.customs) {
      const targetCustoms = filters.customs.toLowerCase();
      const customsMatch = shipRows.some(
        (r) => r.customs && r.customs.toLowerCase().includes(targetCustoms)
      );
      if (!customsMatch) return false;
    }

    // 12. Status Filter (Open / Delivered)
    if (filters.status) {
      const targetStatus = filters.status.toLowerCase();
      const statusMatch = shipRows.some(
        (r) => r.status && r.status.toLowerCase() === targetStatus
      );
      if (!statusMatch) return false;
    }

    // 13. Date Range Filter (Supports Created Date, Req Date, Actual Arrival, Gate Out, Free Time, Cut Off, Delivered, Checkout, Invoices, Missing Docs)
    if (filters.dateFrom || filters.dateTo) {
      const from = filters.dateFrom ? filters.dateFrom.slice(0, 10) : null;
      const to = filters.dateTo ? filters.dateTo.slice(0, 10) : null;

      const dateMatch = shipRows.some((r) => {
        let rowDate = null;
        if (filters.dateType === 'created') rowDate = r.createdAt || r._createdAtUtc || r.created;
        else if (filters.dateType === 'reqDate') rowDate = r.reqDate;
        else if (filters.dateType === 'arrDate') rowDate = r.arrDate;
        else if (filters.dateType === 'gateOut') rowDate = r.gateOut;
        else if (filters.dateType === 'freeOrCut') rowDate = r.free || r.cut || r.freeOrCut || r.cutOff;
        else if (filters.dateType === 'delivered') rowDate = r.deliveredAtUtc || r.deliveredAt;
        else if (filters.dateType === 'checkout') rowDate = r.checkout;
        else if (filters.dateType === 'invRcv') rowDate = r.invRcv;
        else if (filters.dateType === 'missRcv') rowDate = r.missRcv;

        if (!rowDate) return false;

        let d = String(rowDate).slice(0, 10);
        if (String(rowDate).includes('T')) {
          const parsed = new Date(rowDate);
          if (!isNaN(parsed.getTime())) {
            const year = parsed.getFullYear();
            const month = String(parsed.getMonth() + 1).padStart(2, '0');
            const day = String(parsed.getDate()).padStart(2, '0');
            d = `${year}-${month}-${day}`;
          }
        } else if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) {
          const parsed = fixDate(rowDate);
          if (parsed) d = parsed;
        }

        if (from && d < from) return false;
        if (to && d > to) return false;
        return true;
      });

      if (!dateMatch) return false;
    }

    return true;
  });
}

export function countPagePairedDeduction({ groupedShipments }) {
  let count = 0;
  groupedShipments.forEach((shipRows) => {
    shipRows.forEach((r, rIdx) => {
      if (r._pairId && shipRows[rIdx - 1]?._pairId === r._pairId) {
        count++;
      }
    });
  });
  return count;
}
