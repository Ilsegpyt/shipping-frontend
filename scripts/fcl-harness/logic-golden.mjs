// Logic golden-master for the FCL (Ocean Transport) pure functions.
//   node scripts/fcl-harness/logic-golden.mjs --record  -> save snapshots/before/logic.json
//   node scripts/fcl-harness/logic-golden.mjs           -> run again and diff against it (exit 1 on diff)
// No test framework: plain Node + a tiny resolve hook for Vite-style extensionless imports.
// Clock frozen at 2026-06-15 10:30 UTC and TZ=Africa/Cairo so results never depend on "today".
import { spawnSync } from 'node:child_process';
import { registerHooks } from 'node:module';
import * as fs from 'node:fs';
import { mkdtempSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

// ---- fixed timezone: re-run self with TZ set --------------------------------------------------
if (process.env.TZ !== 'Africa/Cairo') {
  const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), ...process.argv.slice(2)], {
    stdio: 'inherit', env: { ...process.env, TZ: 'Africa/Cairo' },
  });
  process.exit(r.status ?? 1);
}

const { REPO, FCL_DIR, SNAP_DIR, listSourceFiles, parseFile, writeJson, readJson } = await import('./lib.mjs');

// ---- frozen clock + browser globals -------------------------------------------------------------
const RealDate = Date;
const FIXED_NOW = RealDate.UTC(2026, 5, 15, 10, 30, 0);
class FakeDate extends RealDate {
  constructor(...a) { super(...(a.length ? a : [FIXED_NOW])); }
  static now() { return FIXED_NOW; }
}
globalThis.Date = FakeDate;
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  clear: () => store.clear(),
};

// ---- resolve './x' -> './x.js' like Vite does ------------------------------------------------
// 'xlsx' -> xlsx.mjs, the same build Vite gives the browser (Node's default CJS build has no SSF).
const XLSX_MJS = pathToFileURL(join(REPO, 'node_modules', 'xlsx', 'xlsx.mjs')).href;
registerHooks({
  resolve(spec, ctx, next) {
    if (spec === 'xlsx') return { url: XLSX_MJS, format: 'module', shortCircuit: true };
    try { return next(spec, ctx); } catch (e) {
      if (!/^\.\.?\//.test(spec)) throw e;
      for (const ext of ['.js', '.jsx', '/index.js']) {
        try { return next(spec + ext, ctx); } catch { /* try next */ }
      }
      throw e;
    }
  },
});

const imp = (f) => import(pathToFileURL(join(FCL_DIR, f)).href);
const fclRules = await imp('fclRules.js');
const fclEngine = await imp('fclEngine.js');
const adapter = await imp('operationsAdapter.js');
const tpt = await imp('tptEngine.js');
const constants = await imp('constants.js');
const XLSX = await import('xlsx');
XLSX.set_fs(fs); // let writeFile/readFile use the disk in Node (the browser downloads instead)

// ---- pull top-level helpers out of .jsx files by name (works wherever they move to) -----------
const topLevelIndex = (() => {
  const idx = {};
  for (const file of listSourceFiles()) {
    const { code, ast } = parseFile(file);
    for (const node of ast.body) {
      const decl = node.type.startsWith('Export') && node.declaration ? node.declaration : node;
      const names = decl.type === 'VariableDeclaration' ? decl.declarations.map((d) => d.id.name)
        : (decl.type === 'FunctionDeclaration' && decl.id ? [decl.id.name] : []);
      const text = code.slice(decl.range[0], decl.range[1]);
      names.forEach((n) => { (idx[n] ??= []).push({ file, text }); });
    }
  }
  return idx;
})();
function loadHelpers(names, preferFile) {
  const src = names.map((n) => {
    const hits = topLevelIndex[n] || [];
    const hit = hits.find((h) => h.file.replace(/\\/g, '/').includes(preferFile)) || hits[0];
    if (!hit) throw new Error(`helper ${n} not found in OceanTransport/`);
    return hit.text;
  }).join('\n');
  return new Function(`${src}\nreturn { ${names.join(', ')} };`)();
}
const det = loadHelpers(['isLockActive', 'parseUtcDate', 'fmtUpdateDateTime', 'fmtTimeOnly'], 'DataEntryTab');
const ana = loadHelpers(['getScaleTicks', 'FALLBACK_LABELS', 'isFallbackLabel', 'isDeliveredRow', 'activityDate',
  'activityDayKey', 'monthBounds', 'freeBucketOf', 'sizeFamily', 'tripsOf', 'pickProps', 'dimStyle'], 'AnalyticsTab');
const dash = loadHelpers(['toGuidOrNull'], 'OceanTransportDashboard');

// ---- serialization of results (Dates, Sets, undefined, NaN, functions, throws) ----------------
const ser = (v) => {
  if (v === undefined) return { $undef: true };
  if (typeof v === 'number' && !Number.isFinite(v)) return { $num: String(v) };
  if (typeof v === 'function') return { $fn: true };
  if (v instanceof RealDate) return { $date: Number.isNaN(v.getTime()) ? 'Invalid' : v.toISOString() };
  if (v instanceof Set) return { $set: [...v].map(ser) };
  if (v instanceof Map) return { $map: [...v].map(([k, x]) => [ser(k), ser(x)]) };
  if (Array.isArray(v)) return v.map(ser);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, ser(x)]));
  return v;
};
const results = {};
const run = (label, fn) => {
  if (label in results) throw new Error(`duplicate case ${label}`);
  try { results[label] = ser(fn()); } catch (e) { results[label] = { $throws: String(e && e.message) }; }
};
const each = (name, fn, inputs) => inputs.forEach((args, i) =>
  run(`${name}#${i} ${JSON.stringify(args, (k, v) => (v === undefined ? '<undef>' : v)).slice(0, 80)}`, () => fn(...args)));

// =============================== CASES ===========================================================
// fclRules
each('fclRules.newFclRule', fclRules.newFclRule, [[], ['line'], ['port', 'OR'], [undefined, 'NOT']]);
each('fclRules.fclRulesJson', fclRules.fclRulesJson, [
  [[]], [null], [undefined],
  [[{ k: 'shipNo', v: '', join: 'AND' }]],
  [[{ k: 'shipNo', v: '  ABC  ', join: 'AND' }, { k: 'line', v: 'MSC' }]],
  [[{ k: 'port', v: 0, join: 'OR' }, { k: 'client', v: null }, { k: 'x', v: '  ', join: 'NOT' }]],
  [[{ k: 'client', v: 'Acme', join: 'NOT' }, { k: 'line', v: 'Maersk', join: 'OR' }]],
]);
run('fclRules.ARCHIVE_ONLY_FILTERS', () => [...fclRules.ARCHIVE_ONLY_FILTERS]);

// constants
run('constants.COLS', () => constants.COLS);
run('constants.CONTAINER_TYPES', () => constants.CONTAINER_TYPES);
run('constants.GROUPS', () => constants.GROUPS);
run('constants.MASTER_DEFAULTS', () => constants.MASTER_DEFAULTS);
run('constants.FCL_RULES', () => constants.FCL_RULES);
run('constants.PAIR_MERGE_COLS', () => constants.PAIR_MERGE_COLS);
each('constants.is20Container', constants.is20Container, [[''], [null], ['DryStandard20'], ["20' Dry"], ['DryHigh40'], ['Tank20'], ['40HC']]);
each('constants.getPortPriorityRank', constants.getPortPriorityRank, [
  [null], [{ code: 'egais' }], [{ code: 'EGDAM' }], [{ name: 'Ain Sokhna' }], [{ name: 'Sokhna Port' }],
  [{ name: 'Adabiya' }], [{ name: 'Alexandria' }], [{ name: 'El Dekheila' }], [{ name: 'Abu Kir' }],
  [{ name: 'Port Said East' }], [{ name: 'Port Said' }], [{ name: 'Damietta' }], [{ name: 'Jebel Ali', code: 'AEJEA' }],
]);
run('constants.sortPortsWithPriority', () => constants.sortPortsWithPriority([
  { name: 'Jebel Ali', code: 'AEJEA' }, { name: 'Damietta' }, { name: 'Alexandria', code: 'EGALY' },
  { name: 'Antwerp' }, { name: 'Ain Sukhna', code: 'EGAIS' }, { name: 'Port Said' }, {},
]));
each('constants.sortPortsWithPriority', constants.sortPortsWithPriority, [[null], [[]]]);

// operationsAdapter
each('adapter.normalizeContainerType', adapter.normalizeContainerType, [
  [''], [null], ['DryStandard20'], ['drystandard40'], ["20' Dry"], ['20 tank'], ['tank'], ['20 reefer'], ['reefer'],
  ['open top high'], ['open 20'], ['open'], ['flat 20'], ['flat high'], ['flat'], ['45'], ['40 HC'], ['high cube'],
  ['20GP'], ['40GP'], ['LCL'], ['  '],
]);
each('adapter.cleanDocValue', adapter.cleanDocValue, [
  [''], [null], ['---'], ['—'], ['none'], ['NULL'], ['undefined'], ['لا يوجد'], ['مكتمل'], ['لايوجد'], ['  Invoice  '], [0], ['. _'],
]);
const OP_IMPORT = {
  id: 'a1b2c3d4-0000-0000-0000-000000000001', operationType: 'Import', shipmentNumber: 'SH-1', numberOfContainers: 3,
  certificateNumber: 'C-9', clientName: 'Acme', clientId: 'c1', shippingLineName: 'MSC', shippingLineId: 'l1',
  createdAtUtc: '2026-06-01T08:00:00Z', createdByName: 'Ali', createdByUserId: 'U1', status: 'Open', source: 'Import',
  lockedByUserId: 'U2', lockedByName: 'Sara', lockedAtUtc: '2026-06-15T10:25:00Z', invoicesReceivedDate: '2026-06-03T00:00:00',
  missingDocs: 'none', reopenedByUserId: 'u1', reopenedAtUtc: '2026-06-05T10:00:00Z', reopenReason: 'fix',
  importDetails: { mblNumber: 'MBL1', podName: 'Alexandria', podId: 'p1', terminalName: 'T1', terminalId: 't1', terminalCode: 'TC',
    destination: 'Cairo', requiredOffloadingDate: '2026-06-10T00:00:00', requiredOffloadingTime: '09:30:00' },
  containers: [
    { id: 'k1', ordinal: 1, containerNumber: 'MSCU1', containerType: 'DryStandard20', vehicleCarNumber: 'ABC 1', freeTimeTill: '2026-06-20T00:00:00',
      transporterName: 'TR', transporterId: 'tr1', vehicleId: 'v1', driverName: 'D', driverId: 'd1', driverMobileNumber: '010',
      checkOutFromThePort: '2026-06-09T12:00:00', actualArrivalDate: '2026-06-10T00:00:00', actualArrivalTime: '11:15:00',
      gateOutDate: '2026-06-09', gateOutTime: '22:00:00', updates: [{ id: 'u', details: 'x' }], missingDocsReceivedDate: '2026-06-04' },
    { id: 'k2', ordinal: 2, containerNumber: 'MSCU2', containerType: "20' Dry", vehicleCarNumber: 'abc 1' },
    { id: 'k3', ordinal: 3, containerNumber: 'MSCU3', containerType: '40 HC', destination: 'Giza', missingDocs: 'Invoice' },
  ],
};
const OP_EXPORT = {
  id: 'ffeeddcc-0000-0000-0000-000000000002', operationType: 1, numberOfContainers: 2, createdAtUtc: '2026-06-02T08:00:00Z',
  CreatedByName: 'Mona', status: 'Delivered', deliveredAtUtc: '2026-06-12T10:00:00Z', deliveredByUserId: 'U9', createdByUserId: 'u9',
  createdByName: 'Mona',
  exportDetails: { bookingNumber: 'BK1', clearanceType: 'BOSLA', customs: 'Port', polName: 'Alexandria', polId: 'p1', terminalName: 'T2',
    podName: 'Jebel Ali', powName: '', cutOffDate: '2026-06-14T00:00:00' },
  containers: [
    { id: 'e1', ordinal: 1, containerType: 'DryStandard20', vehicleId: 'v7', requiredLoadingDate: '2026-06-13', requiredLoadingTime: '14:00:00' },
    { id: 'e2', ordinal: 2, containerType: 'DryStandard20', vehicleId: 'v7' },
  ],
};
const OP_EMPTY = { id: '99999999-0000-0000-0000-000000000003', operationType: 0, importDetails: { destination: 'Suez' }, containers: [] };
const OP_NOID = { shipmentNumber: 'SHX', operationType: 'Export', createdAtUtc: null };
each('adapter.mapBackendOperationsToFrontend', adapter.mapBackendOperationsToFrontend, [
  [], [null], [{}], [[OP_EMPTY]], [[OP_NOID]], [[OP_IMPORT, OP_EXPORT, OP_EMPTY]],
]);
run('adapter.mapBackendOperationsToFrontend savedPairs', () => {
  localStorage.setItem('ocean_container_pairs', JSON.stringify({ k1: 'P', k3: 'P', k2: 'Q' }));
  try {
    const ops = [{ ...OP_IMPORT, containers: [OP_IMPORT.containers[2], OP_IMPORT.containers[0], OP_IMPORT.containers[1]] }];
    return adapter.mapBackendOperationsToFrontend(ops);
  } finally { localStorage.clear(); }
});
run('adapter.mapBackendOperationsToFrontend badPairsJson', () => {
  localStorage.setItem('ocean_container_pairs', '{oops');
  try { return adapter.mapBackendOperationsToFrontend([OP_IMPORT]); } finally { localStorage.clear(); }
});

// tptEngine
each('tpt.fixDate', tpt.fixDate, [
  [null], [undefined], [''], [' - '], [46026], [45000.5], [9999], ['2026-01-04'], ['2026-01-04T22:00:00Z'], ['4/Jan/26'],
  ['04 Jan 2026'], ['4-January-2026'], ['4/Foo/26'], ['4/Jan'], ['04-Nov'], ['13/05/2026'], ['5/13/2026'], ['1/2/26'],
  ['15/06'], ['32/01'], ['garbage'], [new Date(RealDate.UTC(2026, 0, 3, 23, 0))], [true],
]);
each('tpt.fmtDay', tpt.fmtDay, [[''], [null], ['2026-01-04'], ['4/Jan/26'], ['nonsense'], [46026]]);
each('tpt.normTime', tpt.normTime, [
  [null], [''], [0.5], [0.999999], [1.25], ['8'], ['8am'], ['10pm'], ['12am'], ['12pm'], ['22'], ['24'], ['9:5'], ['09:30'],
  ['9.45'], ['2:30 PM'], ['02:30am'], ['14:30:59'], ['25:00'], ['10:61'], ['abc'], [new Date(2026, 0, 1, 7, 5)],
]);
each('tpt.fmtTime12', tpt.fmtTime12, [[null], [''], ['00:00'], ['12:00'], ['13:05'], ['23:59'], ['abc'], [0.75]]);
each('tpt.safeTimeOnly', tpt.safeTimeOnly, [[null], [''], ['9'], ['2:30 PM'], ['abc'], ['23:59']]);
each('tpt.parseDateTimeSafe', tpt.parseDateTimeSafe, [
  [null, null], ['', '10:00'], ['bad', '10:00'], ['2026-06-10', null], ['2026-06-10', ''], ['2026-06-10', '08:30 AM'],
  ['2026-06-10', '8:30pm'], ['2026-06-10', '12:00 AM'], ['2026-06-10', '14:30'], ['2026-06-10', '14:30:15'],
  ['2026-06-10', '7'], ['10/06/2026', 'x:y'], [46026, '01:00'],
]);
run('tpt.computeBayata', () => tpt.computeBayata({}));
const ROWS = [
  { dir: 'Import', bl: 'B1', cntr: 'C1', status: 'Open', free: '2026-06-20', reqDate: '2026-06-10', reqTime: '09:30', arrDate: '2026-06-10', arrTime: '11:15', gateOut: '2026-06-09', gateOutT: '22:00' },
  { dir: 'Import', bl: 'B1', cntr: 'C2', status: 'Open', free: '2026-06-10', reqDate: '2026-06-12' },
  { dir: 'Import', bl: '', cntr: 'C3', status: 'delivered', free: '2026-09-30', load: '2026-06-01' },
  { dir: 'Export', booking: 'K1', cntr: '', pol: 'Alex', reqDate: '2026-06-13', reqTime: '2pm', cut: '2026-06-14', deliveredAt: '-' },
  { dir: 'Export', booking: 'K1', cntr: '', pol: 'Alex', pow: 'Dam', reqDate: '2026-06-13', arrDate: 'null', vol: '7' },
  { dir: 'Import', bl: 'B2', cntr: 'C4', free: '2026-06-11', reqDate: '2026-06-10', arrDate: '2026-06-09', arrTime: '08:00', gateOut: '2026-06-10', gateOutT: '09:00' },
  { dir: 'Import', bl: 'B3', cntr: 'C5', free: '2026-06-13', reqDate: '2026-06-10', arrDate: '2026-04-01' },
];
run('tpt.enrich ROWS', () => tpt.enrich(ROWS));
run('tpt.enrich empty', () => tpt.enrich([]));
run('tpt.exportToExcel', () => {
  const dir = mkdtempSync(join(tmpdir(), 'fcl-xlsx-'));
  const cwd = process.cwd();
  process.chdir(dir);
  try {
    const entry = { Import: ROWS.filter((r) => r.dir === 'Import'), Export: ROWS.filter((r) => r.dir === 'Export') };
    const outs = {};
    for (const d of ['Import', 'Export', 'Both']) {
      tpt.exportToExcel(entry, {}, d);
      const fname = `TPT_REPORT_${new Date().toISOString().slice(0, 10)}.xlsx`;
      if (!existsSync(join(dir, fname))) { outs[d] = { missing: fname }; continue; }
      const wb = XLSX.readFile(join(dir, fname));
      outs[d] = { file: fname, sheets: Object.fromEntries(wb.SheetNames.map((s) => [s, XLSX.utils.sheet_to_json(wb.Sheets[s], { header: 1, defval: '' })])) };
      rmSync(join(dir, fname));
    }
    return outs;
  } finally { process.chdir(cwd); rmSync(dir, { recursive: true, force: true }); }
});

// fclEngine
const IM = { dir: 'Import', cntr: 'MSCU1', bl: 'B1', line: 'msc ', pod: 'Alexandria', size: 'DryStandard40', dest: 'Cairo',
  free: '2026-06-20', reqDate: '2026-06-10', reqTime: '09:00', status: 'Open' };
const EX = { dir: 'Export', cntr: '', booking: 'K1', line: 'MSC', pol: 'alexandria', size: 'DryStandard40', dest: 'cairo',
  reqDate: '2026-06-12', reqTime: '10:00', status: 'Open', _rowId: 'r1' };
each('fclEngine.fclEvaluate', fclEngine.fclEvaluate, [
  [IM, EX], [{ ...IM, free: '2026-06-13' }, EX], [{ ...IM, line: 'CMA' }, EX], [{ ...IM, reqDate: '2026-06-12' }, EX],
  [{}, {}], [{ ...IM, free: 'bad' }, { ...EX, reqTime: '25:00' }], [{ ...IM, size: '' }, { ...EX, size: '' }],
]);
run('fclEngine.FCL_RULE_KEYS', () => fclEngine.FCL_RULE_KEYS);
const CAND_ROWS = [
  IM, { ...IM, cntr: 'MSCU2', bl: 'B2', line: 'CMA' }, { ...IM, cntr: '(TBA)' }, { ...IM, cntr: 'MSCU3', status: 'Delivered' },
  { ...IM, cntr: 'MSCU4', _containerId: 'CID4' }, { ...IM, cntr: 'MSCU5', bl: 'B5' },
  EX, { ...EX, _rowId: 'r2', dest: 'Giza' }, { ...EX, _rowId: 'r3', cntr: 'X' }, { ...EX, _rowId: 'r4', reqDate: '' }, { ...EX, _rowId: 'r1' },
];
each('fclEngine.fclCandidates', fclEngine.fclCandidates, [
  [], [CAND_ROWS], [CAND_ROWS, new Set()], [CAND_ROWS, null],
  [CAND_ROWS, new Set(['cid4', 'MSCU5|B5', 'mscu1|b1|k1|r1'])],
  [CAND_ROWS, ['MSCU5|B5|SOMEBOOKING', 42, null]],
]);

// DataEntryTab helpers
each('DataEntryTab.isLockActive', det.isLockActive, [
  [null], [''], ['bad'], ['2026-06-15T10:25:00Z'], ['2026-06-15T10:19:00Z'], ['2026-06-15T10:25:00Z', 3], ['2026-06-15T10:31:00Z'],
]);
each('DataEntryTab.parseUtcDate', det.parseUtcDate, [
  [null], ['  '], ['2026-06-15T10:00:00'], ['2026-06-15T10:00:00Z'], ['2026-06-15T10:00:00+02:00'], ['2026-06-15T10:00:00-05:00'],
  ['2026-06-15'], ['nope'],
]);
each('DataEntryTab.fmtUpdateDateTime', det.fmtUpdateDateTime, [[null], ['2026-06-15T22:05:00'], ['2026-01-01T00:00:00Z'], ['bad']]);
each('DataEntryTab.fmtTimeOnly', det.fmtTimeOnly, [[null], ['2026-06-15T22:05:00'], ['bad']]);

// OceanTransportDashboard helpers
each('Dashboard.toGuidOrNull', dash.toGuidOrNull, [
  [null], [42], [''], ['  a1b2c3d4-0000-0000-0000-000000000001  '], ['A1B2C3D4-0000-0000-0000-00000000000F'], ['not-a-guid'],
]);

// AnalyticsTab helpers
each('AnalyticsTab.getScaleTicks', ana.getScaleTicks, [[0], [-1], [null], [3], [8], [20], [40], [80], [120], [200], [400], [800], [1500], [4321]]);
each('AnalyticsTab.isFallbackLabel', ana.isFallbackLabel, [[''], [null], ['Unknown'], [' غير محدد '], ['Other'], ['MSC'], ['No Data']]);
each('AnalyticsTab.isDeliveredRow', ana.isDeliveredRow, [
  [{}], [{ status: ' Delivered ' }], [{ deliveredAt: '-' }], [{ deliveredAt: '2026-01-01' }], [{ arrDate: 'NULL' }], [{ arrDate: '2026-01-01' }],
]);
each('AnalyticsTab.activityDayKey', ana.activityDayKey, [
  [{}], [{ load: '2026-06-10' }], [{ arrDate: '2026-06-10T23:30:00Z' }], [{ createdAt: 'bad' }], [{ gateOut: '2026-02-01', reqDate: '2026-03-01' }],
]);
each('AnalyticsTab.monthBounds', ana.monthBounds, [['2026-02'], ['2024-02'], ['2026-12'], ['2026-04']]);
each('AnalyticsTab.freeBucketOf', ana.freeBucketOf, [[{}], [{ freeDays: null }], [{ freeDays: -1 }], [{ freeDays: 0 }], [{ freeDays: 2 }], [{ freeDays: 5 }], [{ freeDays: 6 }]]);
each('AnalyticsTab.sizeFamily', ana.sizeFamily, [[''], ['DryStandard20'], ['40HC'], ['DryHigh45'], ['LCL'], ['weird']]);
each('AnalyticsTab.tripsOf', ana.tripsOf, [[[]], [[{ _pairId: 'p' }, { _pairId: 'p' }, {}]], [[{ _pairId: 'a' }, { _pairId: 'b' }, { _pairId: 'a' }, { _pairId: 'b' }]]]);
run('AnalyticsTab.pickProps', () => {
  let picks = 0;
  const p = ana.pickProps(true, () => { picks++; }, false, 'T');
  const ev = (key) => ({ key, preventDefault() {} });
  p.onKeyDown(ev('Enter')); p.onKeyDown(ev(' ')); p.onKeyDown(ev('a'));
  return { keys: Object.keys(p), role: p.role, tabIndex: p.tabIndex, pressed: p['aria-pressed'], title: p.title, picks, off: ana.pickProps(false, null, true, 'x') };
});
each('AnalyticsTab.dimStyle', ana.dimStyle, [[true, false], [true, true], [false, false]]);
run('AnalyticsTab.FALLBACK_LABELS', () => [...ana.FALLBACK_LABELS]);

// =============================== RECORD / COMPARE ================================================
const BEFORE = join(SNAP_DIR, 'before', 'logic.json');
const AFTER = join(SNAP_DIR, 'after', 'logic.json');
const count = Object.keys(results).length;
if (process.argv.includes('--record')) {
  writeJson(BEFORE, results);
  console.log(`Recorded ${count} logic cases -> ${BEFORE}`);
  process.exit(0);
}
const before = readJson(BEFORE);
if (!before) { console.error(`No baseline at ${BEFORE}. Run with --record first.`); process.exit(2); }
writeJson(AFTER, results);
const diffs = [];
for (const k of Object.keys(before)) {
  if (!(k in results)) diffs.push(`missing case: ${k}`);
  else if (!isDeepStrictEqual(before[k], results[k])) {
    diffs.push(`CHANGED ${k}\n      before: ${JSON.stringify(before[k]).slice(0, 300)}\n      now:    ${JSON.stringify(results[k]).slice(0, 300)}`);
  }
}
for (const k of Object.keys(results)) if (!(k in before)) diffs.push(`new case (not in baseline): ${k}`);
diffs.slice(0, 40).forEach((d) => console.log(`  - ${d}`));
console.log(`\nLOGIC: ${diffs.length ? 'FAIL' : 'PASS'} (${count} cases, ${diffs.length} differences)`);
process.exit(diffs.length ? 1 : 0);
