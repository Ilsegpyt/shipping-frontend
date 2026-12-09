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

// Container number: 4 letters + 7 digits. Blank is allowed (the number may arrive later).
export const isValidContainerNumber = (value) => {
  const number = String(value ?? '').trim();
  return !number || /^[A-Z]{4}[0-9]{7}$/i.test(number);
};

export const containerNumberMessage = (lang, label) =>
  lang === 'ar'
    ? `رقم الكونتينر غير صحيح (${label}). لازم يكون 4 حروف إنجليزي و7 أرقام، مثال: MSCU1234567`
    : `Invalid container number (${label}). It must be 4 letters followed by 7 digits, e.g. MSCU1234567`;

const isBlank = (value) => String(value ?? '').trim() === '';

/** Column keys the user emptied: they had a value when editing started and are blank now. */
export const emptiedColumns = (row, original) =>
  original ? Object.keys(original).filter((k) => !k.startsWith('_') && k in row && !isBlank(original[k]) && isBlank(row[k])) : [];

// Column key -> ClearableContainerField in the API.
const CLEARABLE_CONTAINER_FIELDS = {
  cntr: 'ContainerNumber',
  trucker: 'Transporter',
  car: 'Vehicle',
  driver: 'Driver',
  arrDate: 'ActualArrivalDate',
  arrTime: 'ActualArrivalTime',
  gateOut: 'GateOutDate',
  gateOutT: 'GateOutTime',
  checkout: 'CheckOutFromThePort',
  missDoc: 'MissingDocs',
  missRcv: 'MissingDocsReceivedDate',
};

export const toClearFields = (row) => {
  const emptied = row._emptied || [];
  const fields = emptied.map((k) => CLEARABLE_CONTAINER_FIELDS[k]).filter(Boolean);
  // A mobile saved without a driver name has nothing else left to send once it is emptied.
  if (emptied.includes('mob') && isBlank(row.driver) && !fields.includes('Driver')) fields.push('Driver');
  return fields;
};

const sameText = (a, b) => !isBlank(a) && String(a).trim().toLowerCase() === String(b ?? '').trim().toLowerCase();

/**
 * Driver part of the save payload: a listed driver goes by id, any other driver goes as typed.
 * Many drivers share a first name, so the name and the mobile must both agree with the list.
 */
export const toDriverFields = (row, drivers = []) => {
  const name = String(row.driver ?? '').trim();
  const mobile = String(row.mob ?? '').trim();
  const matches = (d) =>
    (name || mobile) &&
    (!name || sameText(name, d.name) || sameText(name, d.driverNumber)) &&
    (!mobile || sameText(mobile, d.mobileNumber));

  const current = row.driverId ? drivers.find((d) => d.id === row.driverId) : null;
  const driverId = row.driverId && (!current || matches(current))
    ? row.driverId
    : drivers.find(matches)?.id || null;

  return driverId
    ? { driverId, driverName: null, driverMobile: null }
    : { driverId: null, driverName: name || null, driverMobile: mobile || null };
};
