import { useEffect, useMemo, useState } from "react";
import {
  DEFAULT_EXCLUDED_CUSTOMS_COLS,
  fetchAllCustomsShipments,
  getCustomsExportFields,
  getShipmentFilterDate,
  getShipmentSearchText,
} from "../lib/fclExportHelper.js";

/**
 * Shared state hook for FCL-style Customs Clearance Export Excel & Email Draft modals.
 * If rows are pre-selected in the table, uses those immediately; otherwise fetches all
 * shipments for the active report type and status across pages.
 */
export function useCustomsPickerState({
  reportType,
  status = "Open",
  initialRows = [],
  preSelectedIds = [],
  search = "",
  alert = "",
  rulesJson = "",
  sortBy = "",
  sortDirection = "",
  fmt,
  maxShipments = null,
  onLimitReached,
}) {
  const availableCols = useMemo(() => getCustomsExportFields(reportType), [reportType]);
  const hasPreSelection = Array.isArray(preSelectedIds) && preSelectedIds.length > 0;
  const limit = Number.isFinite(maxShipments) && maxShipments > 0 ? maxShipments : null;

  const [selectedColKeys, setSelectedColKeys] = useState(
    () => new Set(availableCols.filter((c) => !DEFAULT_EXCLUDED_CUSTOMS_COLS.has(c.key)).map((c) => c.key)),
  );
  const [shipments, setShipments] = useState(() => (Array.isArray(initialRows) ? initialRows : []));
  const [loadingShipments, setLoadingShipments] = useState(!hasPreSelection);
  const [loadError, setLoadError] = useState("");
  const [selectedIds, setSelectedIds] = useState(() => {
    let initialIds;
    if (hasPreSelection) {
      const base = Array.isArray(initialRows) ? initialRows : [];
      const valid = preSelectedIds.filter((id) => base.some((r) => r.id === id));
      initialIds = valid.length > 0 ? valid : preSelectedIds;
    } else {
      initialIds = (initialRows || []).map((r) => r.id);
    }
    return new Set(limit ? initialIds.slice(0, limit) : initialIds);
  });

  const [searchTerm, setSearchTerm] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  useEffect(() => {
    if (hasPreSelection) return undefined;

    let alive = true;
    fetchAllCustomsShipments({ reportType, status, search, alert, rulesJson, sortBy, sortDirection })
      .then((all) => {
        if (!alive) return;
        setShipments(all);
        const allIds = all.map((r) => r.id);
        setSelectedIds(new Set(limit ? allIds.slice(0, limit) : allIds));
        setLoadingShipments(false);
      })
      .catch(() => {
        if (!alive) return;
        setLoadError(
          fmt.t(
            "Could not load all pages; showing current page rows.",
            "تعذر تحميل كل الصفحات؛ معروض صفوف الصفحة الحالية فقط.",
          ),
        );
        setLoadingShipments(false);
      });

    return () => {
      alive = false;
    };
  }, [hasPreSelection, reportType, status, search, alert, rulesJson, sortBy, sortDirection, fmt, limit]);

  const filteredShipments = useMemo(() => {
    const q = searchTerm.toLowerCase().trim();
    const from = dateFrom ? dateFrom.slice(0, 10) : "";
    const to = dateTo ? dateTo.slice(0, 10) : "";

    return shipments.filter((s) => {
      if (q && !getShipmentSearchText(s, fmt).includes(q)) return false;
      if (from || to) {
        const rowDate = getShipmentFilterDate(s);
        if (!rowDate) return false;
        if (from && rowDate < from) return false;
        if (to && rowDate > to) return false;
      }
      return true;
    });
  }, [shipments, searchTerm, dateFrom, dateTo, fmt]);

  const toggleCol = (key) => {
    setSelectedColKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const allColsSelected = availableCols.length > 0 && availableCols.every((c) => selectedColKeys.has(c.key));
  const toggleAllCols = () => {
    setSelectedColKeys(allColsSelected ? new Set() : new Set(availableCols.map((c) => c.key)));
  };

  const toggleShipment = (id) => {
    if (limit && !selectedIds.has(id) && selectedIds.size >= limit) {
      onLimitReached?.(limit);
      return;
    }
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const allVisibleShipmentsSelected = limit
    ? selectedIds.size >= Math.min(limit, filteredShipments.length) && selectedIds.size > 0
    : filteredShipments.length > 0 && filteredShipments.every((s) => selectedIds.has(s.id));

  const toggleAllShipments = () => {
    if (limit) {
      setSelectedIds((prev) => {
        if (prev.size > 0) return new Set();
        return new Set(filteredShipments.slice(0, limit).map((s) => s.id));
      });
      return;
    }

    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allVisibleShipmentsSelected) {
        filteredShipments.forEach((s) => next.delete(s.id));
      } else {
        filteredShipments.forEach((s) => next.add(s.id));
      }
      return next;
    });
  };

  const chosenCols = useMemo(
    () => availableCols.filter((c) => selectedColKeys.has(c.key)),
    [availableCols, selectedColKeys],
  );
  const chosenShipments = useMemo(
    () => shipments.filter((s) => selectedIds.has(s.id)),
    [shipments, selectedIds],
  );

  return {
    availableCols,
    selectedColKeys,
    allColsSelected,
    toggleCol,
    toggleAllCols,
    shipments,
    filteredShipments,
    selectedIds,
    allVisibleShipmentsSelected,
    toggleShipment,
    toggleAllShipments,
    loadingShipments,
    loadError,
    searchTerm,
    setSearchTerm,
    dateFrom,
    setDateFrom,
    dateTo,
    setDateTo,
    chosenCols,
    chosenShipments,
    maxShipments: limit,
  };
}
