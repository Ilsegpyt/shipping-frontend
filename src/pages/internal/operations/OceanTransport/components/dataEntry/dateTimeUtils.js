export const isLockActive = (lockedAtUtc, timeoutMinutes = 10) => {
  if (!lockedAtUtc) return false;
  try {
    const lockTime = new Date(lockedAtUtc).getTime();
    if (isNaN(lockTime)) return false;
    return Date.now() - lockTime < timeoutMinutes * 60 * 1000;
  } catch {
    return false;
  }
};

export const parseUtcDate = (utcStr) => {
  if (!utcStr) return null;
  const raw = String(utcStr).trim();
  if (!raw) return null;
  // If string has date + time but no timezone indicator ('Z' or '+' or '-'), treat as UTC by appending 'Z'
  const iso = (!raw.endsWith('Z') && !raw.includes('+') && !/T.*\d{2}-\d{2}$/.test(raw))
    ? `${raw}Z`
    : raw;
  const d = new Date(iso);
  return isNaN(d.getTime()) ? null : d;
};

const fmtUpdateDateTime = (dateStr) => {
  if (!dateStr) return '';
  const d = parseUtcDate(dateStr);
  if (!d) return String(dateStr);
  const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  const day = String(d.getDate()).padStart(2, '0');
  const mon = months[d.getMonth()];
  const yr = d.getFullYear();
  const hrs = String(d.getHours()).padStart(2, '0');
  const mins = String(d.getMinutes()).padStart(2, '0');
  return `${day}-${mon}-${yr} · ${hrs}:${mins}`;
};

const fmtTimeOnly = (dateStr) => {
  if (!dateStr) return '';
  const d = parseUtcDate(dateStr);
  if (!d) return '';
  const hrs = String(d.getHours()).padStart(2, '0');
  const mins = String(d.getMinutes()).padStart(2, '0');
  return `${hrs}:${mins}`;
};

export { fmtUpdateDateTime, fmtTimeOnly };
