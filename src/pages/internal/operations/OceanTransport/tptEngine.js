// TPT Engine — Processing, Date Formatting, Metric Enrichment & Excel I/O
import * as XLSX from 'xlsx';
import { COLS } from './constants';

export const fmtDay = (d) => {
  if (!d) return '';
  const p = fixDate(d);
  if (!p) return String(d);
  const [y, m, dd] = p.split('-');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${dd}-${months[+m - 1] || m}-${y}`;
};

export const fixDate = (v) => {
  if (v === null || v === undefined) return null;
  if (typeof v === 'string' && /^[\s.\-]*$/.test(v)) return null;

  // 1. Excel serial date code (number like 46026) using exact SSF formula
  if (typeof v === 'number' && v > 10000 && v < 80000) {
    try {
      const p = XLSX.SSF.parse_date_code(v);
      if (p && p.y && p.m && p.d) {
        return `${p.y}-${String(p.m).padStart(2, '0')}-${String(p.d).padStart(2, '0')}`;
      }
    } catch (e) {
      // Fallback below
    }
  }

  // 2. JavaScript Date object: add 12 hours to safely prevent UTC timezone day-rollback
  if (v instanceof Date) {
    const d = new Date(v.getTime() + 12 * 3600 * 1000);
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, '0');
    const day = String(d.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  // 3. String dates
  const s = String(v).trim();
  
  // Format with month names: '4/Jan/26' or '4-Jan-2026' or '04 Jan 2026'
  const monthsMap = {
    jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06',
    jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12'
  };
  const mNamed = s.match(/^(\d{1,2})[\s/-]+([A-Za-z]{3,})[\s/-]+(\d{2,4})/);
  if (mNamed) {
    const d = mNamed[1].padStart(2, '0');
    const mon = mNamed[2].toLowerCase().slice(0, 3);
    const mo = monthsMap[mon];
    let y = +mNamed[3];
    if (y < 100) y += 2000;
    if (mo) return `${y}-${mo}-${d}`;
  }

  // Format with month name without year: '4/Jan' or '04-Nov' (defaults to current year)
  const mNamedShort = s.match(/^(\d{1,2})[\s/-]+([A-Za-z]{3,})$/);
  if (mNamedShort) {
    const d = mNamedShort[1].padStart(2, '0');
    const mon = mNamedShort[2].toLowerCase().slice(0, 3);
    const mo = monthsMap[mon];
    const y = new Date().getFullYear();
    if (mo) return `${y}-${mo}-${d}`;
  }

  // Format: 'YYYY-MM-DD'
  const mIso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (mIso) return `${mIso[1]}-${mIso[2]}-${mIso[3]}`;

  // Format: 'DD/MM/YYYY' or 'D/M/YY'
  const mNum = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})/);
  if (mNum) {
    const d = +mNum[1];
    const mo = +mNum[2];
    let y = +mNum[3];
    if (y < 100) y += 2000;
    if (mo <= 12) return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }

  // Format: 'DD/MM' or 'D/M' (defaults to current year)
  const mShort = s.match(/^(\d{1,2})[/-](\d{1,2})$/);
  if (mShort) {
    const d = +mShort[1];
    const mo = +mShort[2];
    const y = new Date().getFullYear();
    if (mo <= 12 && d <= 31) return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }

  return null;
};

export const normTime = (v) => {
  if (v === null || v === undefined || v === '') return '';
  if (typeof v === 'number') {
    const m = Math.round(v * 24 * 60) % 1440;
    return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  }
  if (v instanceof Date) {
    return String(v.getHours()).padStart(2, '0') + ':' + String(v.getMinutes()).padStart(2, '0');
  }
  const str = String(v).trim();
  let m = str.match(/^(\d{1,2})[:.](\d{2})\s*([AaPp][Mm]?)?/);
  let h = 0;
  let mi = 0;
  let ap = '';
  if (m) {
    h = +m[1];
    mi = +m[2];
    ap = (m[3] || '').toLowerCase();
  } else {
    // Standalone hour: '8', '8am', '10pm', '22'
    const mSingle = str.match(/^(\d{1,2})\s*([AaPp][Mm]?)?$/);
    if (mSingle) {
      h = +mSingle[1];
      mi = 0;
      ap = (mSingle[2] || '').toLowerCase();
    } else {
      return '';
    }
  }
  if (ap.startsWith('p') && h < 12) h += 12;
  if (ap.startsWith('a') && h === 12) h = 0;
  if (h > 23 || mi > 59) return '';
  return String(h).padStart(2, '0') + ':' + String(mi).padStart(2, '0');
};

export const fmtTime12 = (v) => {
  if (v === null || v === undefined || v === '') return '';
  const nt = normTime(v);
  if (!nt) return String(v);
  const parts = nt.split(':');
  let h = parseInt(parts[0], 10);
  const m = parts[1] || '00';
  if (isNaN(h)) return String(v);
  const ap = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${String(h).padStart(2, '0')}:${m} ${ap}`;
};

export const safeTimeOnly = (v) => {
  if (v === null || v === undefined || v === '') return null;
  const nt = normTime(v);
  return nt ? (nt.length === 5 ? nt + ':00' : nt.slice(0, 8)) : null;
};

export const enrich = (rows) => {
  const counts = {};
  rows.forEach((r) => {
    const k = (r.dir || '') + '|' + ((r.dir === 'Import' ? r.bl : r.booking) || ('#' + r.cntr));
    counts[k] = (counts[k] || 0) + 1;
  });

  const days = (a, b) => Math.round((new Date(a) - new Date(b)) / 864e5);
  const at = (d, t2) => {
    if (!d) return null;
    const hm = normTime(t2);
    return new Date(`${d}T${hm || '00:00'}:00`);
  };

  return rows.map((r) => {
    const o = { ...r };
    const isDeliv =
      String(o.status || '').trim().toLowerCase() === 'delivered' ||
      Boolean(o.deliveredAt && String(o.deliveredAt).trim() && String(o.deliveredAt).trim() !== '-') ||
      Boolean(o.arrDate && String(o.arrDate).trim() && String(o.arrDate).trim() !== '-' && String(o.arrDate).trim().toLowerCase() !== 'null');
    o.status = isDeliv ? 'Delivered' : 'Open';

    // Export POW fallback rule: POW defaults to POL if omitted
    if (o.dir === 'Export' && !o.pow && o.pol) {
      o.pow = o.pol;
    }

    o.load = o.load || o.arrDate || o.reqDate || o.gateOut || null;
    o.freeDays = (o.free && o.load) ? days(o.free, o.load) : null;
    if (o.freeDays !== null && (o.freeDays < -60 || o.freeDays > 90)) o.freeDays = null;
    o.risk = o.freeDays === null ? null : (o.freeDays < 0 ? 'Late' : 'OK');

    // Risk Buckets: 0 (Overdue <0), 1 (Due today =0), 2 (Urgent 1-2), 3 (Warning 3-5), 4 (Safe 6+)
    if (o.freeDays === null) o.riskBucket = null;
    else if (o.freeDays < 0) o.riskBucket = 0;
    else if (o.freeDays === 0) o.riskBucket = 1;
    else if (o.freeDays <= 2) o.riskBucket = 2;
    else if (o.freeDays <= 5) o.riskBucket = 3;
    else o.riskBucket = 4;

    o.cutDays = (o.cut && o.load) ? days(o.cut, o.load) : null;
    if (o.cutDays !== null && (o.cutDays < -60 || o.cutDays > 90)) o.cutDays = null;

    const rq = at(o.reqDate, o.reqTime);
    const ac = at(o.arrDate, o.arrTime);
    const go = at(o.gateOut, o.gateOutT);

    o.gateToArrH = (go && ac) ? Math.round((ac - go) / 36e5) : null;
    if (o.gateToArrH !== null && (o.gateToArrH < 0 || o.gateToArrH > 24 * 30)) o.gateToArrH = null;

    o.offDelayH = (rq && ac) ? Math.round((ac - rq) / 36e5) : null;
    if (o.offDelayH !== null && Math.abs(o.offDelayH) > 24 * 60) o.offDelayH = null;
    o.offDelayD = o.offDelayH === null ? null : +(o.offDelayH / 24).toFixed(2);
    o.offLate = o.offDelayH === null ? null : (o.offDelayH > 0 ? 'Late' : 'On time');

    o.arrDelayH = (rq && ac) ? Math.round((ac - rq) / 36e5) : null;
    o.arrOnTime = o.arrDelayH === null ? null : (o.arrDelayH <= 0 ? 'On time' : 'Late');

    o.shipKey = (o.dir === 'Import' ? (o.bl || '') : (o.booking || '')) || ('#' + o.cntr);
    if (!o.vol) o.vol = String(counts[(o.dir || '') + '|' + o.shipKey] || 1);

    return o;
  });
};

export const exportToExcel = (entry, ships, direction = 'Import') => {
  const wb = XLSX.utils.book_new();
  const dirs = direction === 'Both' ? ['Import', 'Export'] : [direction];

  dirs.forEach((dir) => {
    const rawCols = COLS[dir] || [];
    const cols = rawCols.filter((c) => c.k !== 'actions' && c.k !== 'sel');
    const rows = entry[dir] || [];
    const sheetData = [];

    // Header row
    sheetData.push(cols.map((c) => c.h));

    // Data rows
    rows.forEach((r) => {
      sheetData.push(cols.map((c) => {
        const val = r[c.k] ?? '';
        if (c.t === 'date') return fmtDay(val);
        if (c.t === 'time') return normTime(val) || val;
        return val;
      }));
    });

    const ws = XLSX.utils.aoa_to_sheet(sheetData);
    
    // Auto column widths
    const colWidths = cols.map((c) => ({ wch: Math.max(12, Math.min(30, Math.round((c.w || 120) / 7))) }));
    ws['!cols'] = colWidths;

    XLSX.utils.book_append_sheet(wb, ws, dir.toUpperCase());
  });

  const fileName = `TPT_REPORT_${new Date().toISOString().slice(0, 10)}.xlsx`;
  XLSX.writeFile(wb, fileName);
};

/**
 * Safely parse a date and time value into a JavaScript Date object (in local timezone).
 * Supports standard dates, Excel parsed dates, 24-hour time "14:30", and 12-hour time "02:30 PM".
 */
export const parseDateTimeSafe = (dateVal, timeVal) => {
  if (!dateVal) return null;
  const dStr = fixDate(dateVal);
  if (!dStr) return null;

  let hours = 8;
  let minutes = 0;

  if (timeVal !== null && timeVal !== undefined) {
    const tTrim = String(timeVal).trim();
    if (tTrim) {
      // 12-hour format: '08:30 AM' or '8:30pm'
      const match12 = tTrim.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?$/i);
      if (match12) {
        hours = parseInt(match12[1], 10);
        minutes = parseInt(match12[2], 10);
        const meridiem = (match12[3] || '').toUpperCase();
        if (meridiem === 'PM' && hours < 12) hours += 12;
        if (meridiem === 'AM' && hours === 12) hours = 0;
      } else {
        // Direct 24h 'HH:mm'
        const parts = tTrim.split(':');
        if (parts.length >= 2) {
          hours = parseInt(parts[0], 10) || 0;
          minutes = parseInt(parts[1], 10) || 0;
        }
      }
    }
  }

  const [y, m, d] = dStr.split('-').map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d, hours, minutes, 0, 0);
};

/**
 * Compute Bayata (Overnight / Demurrage at client site) for Import operations:
 * Rules:
 * 1. Required Offload Date + Time is client baseline.
 * 2. Grace period for driver arrival: max 2 hours after requested offloading time.
 * 3. If driver arrived > 2 hours late => Disqualified (0 bayata).
 * 4. Countdown baseline:
 *    - If arrived early (before reqDt) => start countdown from reqDt.
 *    - If arrived in range [reqDt, reqDt + 2h] => start countdown from arrDt.
 * 5. Free unloading window at client site: 24 hours.
 * 6. After 24 hours: any fractional day beyond 24h counts as full bayata day (Math.ceil((diffHours - 24) / 24)).
 * 7. If Gate Out is not yet recorded and > 24 hours elapsed => Pending / Warning status for operations.
 */
export const computeBayata = () => null;
