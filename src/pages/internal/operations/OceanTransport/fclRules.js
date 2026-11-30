// FCL Data Entry rules (+ Rule, AND / OR / NOT) sent to GET /api/operations as rulesJson.
export const newFclRule = (k = 'shipNo', join = 'AND') => ({ k, v: '', join });

/** rulesJson for the API: only rules with a value; '' when none. */
export const fclRulesJson = (rules) => {
  const active = (rules || [])
    .filter((r) => String(r.v ?? '').trim() !== '')
    .map((r) => ({ k: r.k, v: String(r.v).trim(), join: r.join || 'AND' }));
  return active.length ? JSON.stringify(active) : '';
};

// Dropdown filters of the Delivered / Inactive archives. On the active Import / Export tabs the rules replace them,
// so they are not sent there (and stay out of the active tabs' cache keys).
export const ARCHIVE_ONLY_FILTERS = new Set([
  'client', 'line', 'port', 'transporter', 'containerType', 'destination',
  'clearanceType', 'missingDocs', 'createdBy', 'customs', 'dateFrom', 'dateTo',
]);
