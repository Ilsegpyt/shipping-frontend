import { useState } from 'react';
import { COLS } from '../../../constants';
import { mapBackendOperationsToFrontend } from '../../../operationsAdapter';
import { getPagedOperations } from '../../../../../../../services/operationsService';

export default function useExportEmail() {
  const [isEmailLoading, setIsEmailLoading] = useState(false);
  const [isExportExcelLoading, setIsExportExcelLoading] = useState(false);

  return {
    isEmailLoading,
    isExportExcelLoading,
    setIsEmailLoading,
    setIsExportExcelLoading,
  };
}

// Plain handlers (no React hooks inside): created on every render after the values they read are declared.
export function createExportEmailActions({
  activeRuleParams,
  currentDir,
  exportArchiveFilter,
  filters,
  isExecutiveMaritime,
  lang,
  mergedCols,
  notify,
  onEmailIt,
  onExportExcel,
  rows,
  selectedOps,
  setIsEmailLoading,
  setIsExportExcelLoading,
  user,
}) {
  const copyShipmentRowsToClipboard = async (shipRows, shipRef, dir = currentDir) => {
    try {
      if (!shipRows || shipRows.length === 0) return false;

      const activeCols = (COLS[dir] || COLS.Import || []).filter(
        (c) => !['actions', 'sel', 'opEntered'].includes(c.k)
      );

      const headers = activeCols.map((c) => (lang === 'ar' ? (c.ar || c.h) : c.h));

      const getCellVal = (row, col) => {
        if (col.k === 'updates') {
          const rawUpdates = Array.isArray(row.updates) ? row.updates : [];
          const containerUpdates = rawUpdates.filter(
            (up) => !up.details || (!up.details.startsWith('Export container updated') && !up.details.startsWith('Import container updated'))
          );
          if (containerUpdates.length === 0) return '';
          if (containerUpdates.length === 1) {
            const u = containerUpdates[0];
            const text = (u.details || '').replace(/[\r\n\t]+/g, ' ').trim();
            const by = u.createdByName ? ` (${u.createdByName})` : '';
            return `${text}${by}`;
          }
          return containerUpdates
            .map((u) => {
              const text = (u.details || '').replace(/[\r\n\t]+/g, ' ').trim();
              const by = u.createdByName ? ` (${u.createdByName})` : '';
              return `• ${text}${by}`;
            })
            .filter(Boolean)
            .join('\n');
        }

        let val = row[col.k];
        if (col.k === 'bl' && !val && row.booking) val = row.booking;
        if (col.k === 'reopenReason' && !val && row.reopenReason) val = row.reopenReason;
        if (col.k === 'reopenedAt' && !val) val = row.reopenedAt || (row.reopenedAtUtc ? String(row.reopenedAtUtc).slice(0, 10) : '');
        if (col.t === 'date' && val) return String(val).slice(0, 10);
        if (val === null || val === undefined) return '';
        return String(val).replace(/[\r\n\t]+/g, ' ').trim();
      };

      const colMergeInfo = activeCols.map((col) => {
        const distinctVals = new Set(shipRows.map((r) => getCellVal(r, col)));
        const hasMultipleDifferentValues = distinctVals.size > 1;
        const isMergedColForExcel = col.canUnmerge
          ? (mergedCols[`${shipRef}_${col.k}`] === true)
          : (col.uniq === true);
        const shouldMerge = shipRows.length > 1 && isMergedColForExcel && !hasMultipleDifferentValues;

        return {
          col,
          shouldMerge,
          val: getCellVal(shipRows[0], col),
        };
      });

      const escapeTsvCell = (val) => {
        const str = String(val ?? '');
        if (str.includes('\t') || str.includes('\n') || str.includes('\r') || str.includes('"')) {
          return `"${str.replace(/"/g, '""')}"`;
        }
        return str;
      };

      const escapeHtmlCell = (val) => {
        const str = String(val ?? '')
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;');
        return str.replace(/\r?\n/g, '<br style="mso-data-placement:same-cell;"/>');
      };

      const tsvContent = [
        headers.map(escapeTsvCell).join('\t'),
        ...shipRows.map((row) =>
          activeCols.map((c) => escapeTsvCell(getCellVal(row, c))).join('\t')
        ),
      ].join('\r\n');

      const htmlHeaderRow = `<tr>${activeCols.map((c) => {
        const title = lang === 'ar' ? (c.ar || c.h) : c.h;
        const sub = lang === 'ar' ? c.h : (c.ar || '');
        return `<th style="background-color:#0284c7;color:#ffffff;font-weight:bold;text-align:center;border:1px solid #0369a1;padding:8px 6px;font-family:Calibri,Segoe UI,sans-serif;font-size:11pt;">${escapeHtmlCell(title)}${sub ? `<br/><span style="font-size:8pt;font-weight:normal;opacity:0.85;">${escapeHtmlCell(sub)}</span>` : ''}</th>`;
      }).join('')}</tr>`;

      const htmlBodyRows = shipRows.map((row, rIdx) => {
        const isFirstRow = rIdx === 0;
        const cellsHtml = colMergeInfo
          .map((info) => {
            const { col, shouldMerge } = info;
            if (shouldMerge) {
              if (!isFirstRow) return null;
              const val = info.val;
              return `<td rowspan="${shipRows.length}" style="vertical-align:middle;text-align:center;border:1px solid #cbd5e1;padding:8px;font-family:Calibri,Segoe UI,sans-serif;font-size:10pt;mso-number-format:'\\@';">${escapeHtmlCell(val)}</td>`;
            }

            const val = getCellVal(row, col);
            const isCenterCol = col.t === 'num' || col.t === 'date' || col.t === 'time' || col.k === 'cntr' || col.k === 'size';
            const align = isCenterCol ? 'center' : 'start';
            return `<td style="vertical-align:middle;text-align:${align};border:1px solid #cbd5e1;padding:6px 8px;font-family:Calibri,Segoe UI,sans-serif;font-size:10pt;mso-number-format:'\\@';">${escapeHtmlCell(val)}</td>`;
          })
          .filter(Boolean)
          .join('');

        return `<tr>${cellsHtml}</tr>`;
      }).join('');

      const htmlContent = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><!--[if gte mso 9]><xml><x:ExcelWorkbook><x:ExcelWorksheets><x:ExcelWorksheet><x:Name>Edits Backup</x:Name><x:WorksheetOptions><x:DisplayGridlines/></x:WorksheetOptions></x:ExcelWorksheet></x:ExcelWorksheets></x:ExcelWorkbook></xml><![endif]--></head><body><table border="1" style="border-collapse:collapse;font-family:Calibri,Segoe UI,sans-serif;font-size:10pt;"><thead>${htmlHeaderRow}</thead><tbody>${htmlBodyRows}</tbody></table></body></html>`;

      if (navigator.clipboard && window.ClipboardItem) {
        try {
          const blobHtml = new Blob([htmlContent], { type: 'text/html' });
          const blobText = new Blob([tsvContent], { type: 'text/plain' });
          await navigator.clipboard.write([
            new ClipboardItem({
              'text/plain': blobText,
              'text/html': blobHtml,
            }),
          ]);
        } catch {
          await navigator.clipboard.writeText(tsvContent);
        }
      } else {
        await navigator.clipboard.writeText(tsvContent);
      }

      notify(
        lang === 'ar'
          ? 'تم نسخ البيانات كجدول إكسل مع دمج الخلايا بدقة! افتح شيت إكسل واضغط (Ctrl + V).'
          : 'Data copied as Excel table with merged cells! Open Excel and press (Ctrl + V).',
        'success'
      );
      return true;
    } catch (e) {
      console.error('Clipboard copy error:', e);
      notify(lang === 'ar' ? 'تعذر النسخ إلى الحافظة' : 'Could not copy to clipboard', 'warning');
      return false;
    }
  };
  const handleEmailItClick = async () => {
    if (!onEmailIt) return;
    const selectedList = Array.from(selectedOps);

    // If user explicitly selected specific shipments via checkboxes, email those directly
    if (selectedList.length > 0) {
      onEmailIt(selectedList, rows);
      return;
    }

    // If no shipment is selected, fetch all active shipments for this section so the modal has all of them
    setIsEmailLoading(true);
    try {
      const isDelivered = currentDir === 'Delivered';
      const isDeleted = currentDir === 'Deleted';
      const effectiveOpType = isDelivered
        ? (filters.direction || undefined)
        : (isDeleted ? undefined : currentDir);

      const baseParams = {
        pageSize: 500,
        operationType: effectiveOpType,
        onlyActive: !isDelivered && !isDeleted,
        isDeleted: isDeleted ? true : undefined,
        status: isDelivered ? 'Delivered' : undefined,
        client: exportArchiveFilter(filters.client),
        line: exportArchiveFilter(filters.line),
        port: exportArchiveFilter(filters.port),
        transporter: exportArchiveFilter(filters.transporter),
        containerType: exportArchiveFilter(filters.containerType),
        destination: exportArchiveFilter(filters.destination),
        clearanceType: (effectiveOpType === 'Export' || currentDir === 'Export') ? (exportArchiveFilter(filters.clearanceType)) : undefined,
        missingDocs: exportArchiveFilter(filters.missingDocs),
        createdBy: exportArchiveFilter(filters.createdBy),
        customs: (effectiveOpType === 'Export' || currentDir === 'Export') ? (exportArchiveFilter(filters.customs)) : undefined,
        dateType: filters.dateType || undefined,
        dateFrom: exportArchiveFilter(filters.dateFrom),
        dateTo: exportArchiveFilter(filters.dateTo),
        ...activeRuleParams,
      };

      const res = await getPagedOperations({
        page: 1,
        ...baseParams,
      });

      let allItems = res && Array.isArray(res.items) ? [...res.items] : [];

      // If total items exceed 500 (multiple pages), automatically fetch remaining pages in parallel
      if (res && res.totalPages && res.totalPages > 1) {
        const remainingPages = [];
        for (let p = 2; p <= res.totalPages; p++) {
          remainingPages.push(p);
        }
        const remainingRes = await Promise.all(
          remainingPages.map((p) =>
            getPagedOperations({
              page: p,
              ...baseParams,
            })
          )
        );
        remainingRes.forEach((r) => {
          if (r && Array.isArray(r.items)) {
            allItems = allItems.concat(r.items);
          }
        });
      }

      if (allItems.length > 0) {
        const { entry: mapped } = mapBackendOperationsToFrontend(allItems);
        let targetDirRows;
        if (isDelivered) {
          if (filters.direction === 'Import') {
            targetDirRows = mapped.Import || [];
          } else if (filters.direction === 'Export') {
            targetDirRows = mapped.Export || [];
          } else {
            targetDirRows = [...(mapped.Import || []), ...(mapped.Export || [])];
          }
        } else {
          targetDirRows = mapped[currentDir] || [];
        }
        onEmailIt([], targetDirRows.length > 0 ? targetDirRows : rows);
      } else {
        onEmailIt([], rows);
      }
    } catch (err) {
      console.error('Failed to fetch all operations for email:', err);
      onEmailIt([], rows);
    } finally {
      setIsEmailLoading(false);
    }
  };

  const handleExportExcelClick = async () => {
    if (!onExportExcel) return;
    const selectedList = Array.from(selectedOps);

    // If user explicitly selected specific shipments via checkboxes, export those directly
    if (selectedList.length > 0) {
      if (isExecutiveMaritime && !user?.permissions?.includes('reports.download') && selectedList.length > 3) {
        notify(
          lang === 'ar'
            ? 'الحد الأقصى المسموح بتصديره لرتبتك هو 3 عمليات فقط. يرجى تحديد 3 عمليات كحد أقصى.'
            : 'Maximum allowed export for your role is 3 operations. Please select at most 3.',
          'warning'
        );
        return;
      }
      onExportExcel(selectedList, rows);
      return;
    }

    // If no shipment is selected, fetch all active shipments for this section so the modal has all of them
    setIsExportExcelLoading(true);
    try {
      const isDelivered = currentDir === 'Delivered';
      const isDeleted = currentDir === 'Deleted';
      const effectiveOpType = isDelivered
        ? (filters.direction || undefined)
        : (isDeleted ? undefined : currentDir);

      const baseParams = {
        pageSize: 500,
        operationType: effectiveOpType,
        onlyActive: !isDelivered && !isDeleted,
        isDeleted: isDeleted ? true : undefined,
        status: isDelivered ? 'Delivered' : undefined,
        client: exportArchiveFilter(filters.client),
        line: exportArchiveFilter(filters.line),
        port: exportArchiveFilter(filters.port),
        transporter: exportArchiveFilter(filters.transporter),
        containerType: exportArchiveFilter(filters.containerType),
        destination: exportArchiveFilter(filters.destination),
        clearanceType: (effectiveOpType === 'Export' || currentDir === 'Export') ? (exportArchiveFilter(filters.clearanceType)) : undefined,
        missingDocs: exportArchiveFilter(filters.missingDocs),
        createdBy: exportArchiveFilter(filters.createdBy),
        customs: (effectiveOpType === 'Export' || currentDir === 'Export') ? (exportArchiveFilter(filters.customs)) : undefined,
        dateType: filters.dateType || undefined,
        dateFrom: exportArchiveFilter(filters.dateFrom),
        dateTo: exportArchiveFilter(filters.dateTo),
        ...activeRuleParams,
      };

      const res = await getPagedOperations({
        page: 1,
        ...baseParams,
      });

      let allItems = res && Array.isArray(res.items) ? [...res.items] : [];

      // If total items exceed 500 (multiple pages), automatically fetch remaining pages in parallel
      if (res && res.totalPages && res.totalPages > 1) {
        const remainingPages = [];
        for (let p = 2; p <= res.totalPages; p++) {
          remainingPages.push(p);
        }
        const remainingRes = await Promise.all(
          remainingPages.map((p) =>
            getPagedOperations({
              page: p,
              ...baseParams,
            })
          )
        );
        remainingRes.forEach((r) => {
          if (r && Array.isArray(r.items)) {
            allItems = allItems.concat(r.items);
          }
        });
      }

      if (allItems.length > 0) {
        const { entry: mapped } = mapBackendOperationsToFrontend(allItems);
        let targetDirRows;
        if (isDelivered) {
          if (filters.direction === 'Import') {
            targetDirRows = mapped.Import || [];
          } else if (filters.direction === 'Export') {
            targetDirRows = mapped.Export || [];
          } else {
            targetDirRows = [...(mapped.Import || []), ...(mapped.Export || [])];
          }
        } else {
          targetDirRows = mapped[currentDir] || [];
        }
        onExportExcel([], targetDirRows.length > 0 ? targetDirRows : rows);
      } else {
        onExportExcel([], rows);
      }
    } catch (err) {
      console.error('Failed to fetch all operations for excel export:', err);
      onExportExcel([], rows);
    } finally {
      setIsExportExcelLoading(false);
    }
  };

  return {
    copyShipmentRowsToClipboard,
    handleEmailItClick,
    handleExportExcelClick,
  };
}
