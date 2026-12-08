import * as XLSX from "xlsx-js-style";
import customsClearanceService from "../../../../services/customsClearanceService";
import { cairoStamp } from "./drawerHelpers.js";

// Customs Finance History (approval batches) -> Excel, styled like the other Customs exports (xlsx-js-style).
// Sheet "Batches": one row per approval batch. Sheet "Shipments": one row per priced item of each shipment in each
// batch (Release can have several items per shipment; Arrival is one DTHC item).

const BASE_CURRENCIES = [
  { key: "egp", label: "EGP" },
  { key: "eur", label: "EUR" },
  { key: "usd", label: "USD" },
];

const HEADER_STYLE = {
  fill: { patternType: "solid", fgColor: { rgb: "0F4C81" } },
  font: { name: "Calibri", sz: 11, bold: true, color: { rgb: "FFFFFF" } },
  alignment: { horizontal: "center", vertical: "center", wrapText: true },
  border: {
    top: { style: "thin", color: { rgb: "0B3A63" } },
    bottom: { style: "medium", color: { rgb: "334155" } },
    left: { style: "thin", color: { rgb: "0B3A63" } },
    right: { style: "thin", color: { rgb: "0B3A63" } },
  },
};

const cellStyle = (zebra, numeric) => ({
  fill: { patternType: "solid", fgColor: { rgb: zebra ? "F1F5F9" : "FFFFFF" } },
  font: { name: "Calibri", sz: 10, color: { rgb: "1E293B" } },
  alignment: { horizontal: numeric ? "right" : "center", vertical: "center", wrapText: !numeric },
  border: {
    top: { style: "thin", color: { rgb: "CBD5E1" } },
    bottom: { style: "thin", color: { rgb: "CBD5E1" } },
    left: { style: "thin", color: { rgb: "CBD5E1" } },
    right: { style: "thin", color: { rgb: "CBD5E1" } },
  },
});

const TOTAL_STYLE = {
  fill: { patternType: "solid", fgColor: { rgb: "DCFCE7" } },
  font: { name: "Calibri", sz: 10, bold: true, color: { rgb: "14532D" } },
  alignment: { horizontal: "right", vertical: "center" },
  border: {
    top: { style: "medium", color: { rgb: "166534" } },
    bottom: { style: "thin", color: { rgb: "166534" } },
    left: { style: "thin", color: { rgb: "BBF7D0" } },
    right: { style: "thin", color: { rgb: "BBF7D0" } },
  },
};

// columns: [{ header, width, numeric?, value(row) }]; totals: optional last row values per column index.
function buildSheet(columns, rows, totalsRow) {
  const data = [columns.map((c) => c.header), ...rows.map((r) => columns.map((c) => c.value(r) ?? ""))];
  if (totalsRow) data.push(totalsRow);
  const ws = XLSX.utils.aoa_to_sheet(data);

  columns.forEach((c, cIdx) => {
    const head = XLSX.utils.encode_cell({ r: 0, c: cIdx });
    if (ws[head]) ws[head].s = HEADER_STYLE;
    for (let rIdx = 1; rIdx < data.length; rIdx++) {
      const ref = XLSX.utils.encode_cell({ r: rIdx, c: cIdx });
      if (!ws[ref]) continue;
      const isTotal = totalsRow && rIdx === data.length - 1;
      ws[ref].s = isTotal ? TOTAL_STYLE : cellStyle(rIdx % 2 === 0, c.numeric);
      if (c.numeric && typeof ws[ref].v === "number") ws[ref].z = "#,##0.00";
    }
  });

  ws["!cols"] = columns.map((c) => ({ wch: c.width || 16 }));
  ws["!rows"] = [{ hpt: 30, hpx: 30 }];
  ws["!freeze"] = { xSplit: 0, ySplit: 1 };
  return ws;
}

const num = (v) => (v == null || v === "" ? "" : Number(v));

const extraCodesOf = (batches) =>
  [...new Set(batches.flatMap((b) => [...Object.keys(b.extraTotals || {}), ...(b.items || []).flatMap((i) => Object.keys(i.extraAmounts || {}))]))].sort();

const lineName = (kind, l) => (kind === "Arrival" ? "DTHC" : l.itemName || "");

const sum = (values) => {
  const known = values.filter((v) => v != null && v !== "");
  return known.length ? known.reduce((a, v) => a + Number(v), 0) : "";
};

/** Client names of a finance row: every client of the shipment for Arrival, the house's client for Release. */
export const clientsText = (row, clientName, blank = "—") =>
  (row.clientIds?.length ? row.clientIds : [row.clientId]).map((id) => clientName(id)).filter(Boolean).join(" · ") || blank;

/** "2 / 3" for a Release row of a shipment with several houses, otherwise blank. */
export const houseText = (row) => (row.houseOrdinal && row.houseCount > 1 ? `${row.houseOrdinal} / ${row.houseCount}` : "");

/** Builds and downloads the Excel workbook for the given approval batches. */
export function exportFinanceHistoryExcel({ batches, kind, clientName, fileTag = "" }) {
  const extras = extraCodesOf(batches);
  const dateLabel = kind === "Release" ? "ATA" : "ETA";
  const stamp = (v) => cairoStamp(v, false, " ");

  const currencyCols = (pick) => [
    ...BASE_CURRENCIES.map(({ key, label }) => ({ header: label, width: 14, numeric: true, value: (r) => num(pick(r, key)) })),
    ...extras.map((code) => ({ header: code, width: 14, numeric: true, value: (r) => num(pick(r, code, true)) })),
  ];

  const batchCols = [
    { header: "Reference #", width: 20, value: (b) => b.referenceNumber },
    { header: "Finance", width: 10, value: (b) => b.kind },
    { header: "Approved At (Cairo)", width: 22, value: (b) => stamp(b.approvedAtUtc) },
    { header: "Approved By", width: 22, value: (b) => b.approvedByName },
    { header: "Shipments", width: 11, numeric: true, value: (b) => b.shipmentCount },
    ...currencyCols((b, key, extra) => (extra ? b.extraTotals?.[key] : b[`total${key[0].toUpperCase()}${key.slice(1)}`])),
    { header: "Note", width: 36, value: (b) => b.note || "" },
  ];

  // One row per priced item: amounts are the item's own, so the TOTAL row sums each amount exactly once
  // (it matches the batch totals). A shipment without lines (should not happen after the backfill) falls back
  // to one row with its shipment totals.
  const shipmentRows = batches.flatMap((b) =>
    (b.items || []).flatMap((s) => {
      const lines = s.items?.length ? s.items : [{ ordinal: 1, itemName: null, egp: s.egp, eur: s.eur, usd: s.usd, extraAmounts: s.extraAmounts }];
      return lines.map((l) => ({ ...l, shipment: s, batch: b, count: lines.length }));
    }),
  );
  const shipmentCols = [
    { header: "Reference #", width: 20, value: (r) => r.batch.referenceNumber },
    { header: "Approved At (Cairo)", width: 22, value: (r) => stamp(r.batch.approvedAtUtc) },
    { header: "Shipment #", width: 14, value: (r) => r.shipment.shipmentNumber || "" },
    ...(shipmentRows.some((r) => houseText(r.shipment)) ? [{ header: "House", width: 9, value: (r) => houseText(r.shipment) }] : []),
    { header: "Client", width: 28, value: (r) => clientsText(r.shipment, clientName, "") },
    { header: "MB/L", width: 20, value: (r) => r.shipment.mbl },
    { header: "Shipping Line", width: 20, value: (r) => r.shipment.shippingLine || "" },
    { header: dateLabel, width: 13, value: (r) => r.shipment.referenceDate || "" },
    { header: "Item #", width: 8, value: (r) => `${r.ordinal} / ${r.count}` },
    { header: "Item", width: 30, value: (r) => lineName(kind, r) },
    ...currencyCols((r, key, extra) => (extra ? r.extraAmounts?.[key] : r[key])),
  ];

  const totalsFor = (cols, rows) =>
    cols.map((c, idx) => (idx === 0 ? "TOTAL" : c.numeric ? sum(rows.map(c.value)) : ""));

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, buildSheet(batchCols, batches, totalsFor(batchCols, batches)), "Batches");
  XLSX.utils.book_append_sheet(wb, buildSheet(shipmentCols, shipmentRows, totalsFor(shipmentCols, shipmentRows)), "Shipments");

  const today = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `ILS_Customs_Finance_${kind}_History${fileTag ? `_${fileTag}` : ""}_${today}.xlsx`);
}

/** Fetches every History batch for this kind, search and approval-date range (backend page size max 100). */
export async function fetchAllFinanceHistory({ kind, search = "", fromDate = "", toDate = "" }) {
  const pageSize = 100;
  const first = await customsClearanceService.getFinanceHistory({ kind, pageNumber: 1, pageSize, search, fromDate, toDate });
  const all = [...(first?.items || [])];
  const pages = Math.ceil((first?.totalCount || 0) / pageSize);
  for (let p = 2; p <= pages; p++) {
    const next = await customsClearanceService.getFinanceHistory({ kind, pageNumber: p, pageSize, search, fromDate, toDate });
    all.push(...(next?.items || []));
  }
  return all;
}
