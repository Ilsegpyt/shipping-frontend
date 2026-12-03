// Static safety check for the FCL (Ocean Transport) split.
//   node scripts/fcl-harness/static-check.mjs --record   -> save snapshots/before/static-inventory.json
//   node scripts/fcl-harness/static-check.mjs            -> compare current code against it (exit 1 on FAIL)
//   add --strict to also fail on JSX wiring changes / new UI text.
// Location-independent: a function moved to another file inside OceanTransport/ still counts.
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { buildInventory, writeJson, readJson, SNAP_DIR, REPO } from './lib.mjs';

const args = new Set(process.argv.slice(2));
const STRICT = args.has('--strict');
// --allow-changed=DataEntryTab,AnalyticsTab : top-level code you are intentionally rewriting in this stage (FAIL -> WARN)
const ALLOW_CHANGED = new Set(process.argv.filter((a) => a.startsWith('--allow-changed=')).flatMap((a) => a.split('=')[1].split(',')));
const BEFORE = join(SNAP_DIR, 'before', 'static-inventory.json');
const AFTER = join(SNAP_DIR, 'after', 'static-inventory.json');
const MAP = join(REPO, 'docs', 'fcl-behavior-map.md');

const inv = buildInventory();
const out = { fail: [], warn: [], info: [] };

// ---- 1. behavior map must only reference handlers / backend calls that exist --------------------
function checkMap() {
  if (!existsSync(MAP)) { out.fail.push(`map: ${MAP} not found`); return; }
  const lines = readFileSync(MAP, 'utf8').split(/\r?\n/);
  let header = null;
  let checked = 0;
  for (const line of lines) {
    if (!line.trim().startsWith('|')) { header = null; continue; }
    const cells = line.split('|').slice(1, -1).map((c) => c.trim());
    if (!header) { header = cells.map((c) => c.toLowerCase()); continue; }
    if (cells.every((c) => /^:?-+:?$/.test(c))) continue;
    cells.forEach((cell, i) => {
      const col = header[i] || '';
      const names = [...cell.matchAll(/`([A-Za-z_$][\w$.]*)`/g)].map((m) => m[1]);
      for (const name of names) {
        if (col.startsWith('handler')) {
          checked++;
          if (!inv.functions[name] && !inv.topLevel[name]) out.fail.push(`map: handler \`${name}\` is not defined anywhere in OceanTransport/`);
        } else if (col.startsWith('backend')) {
          checked++;
          const key = name.includes('.') ? name : `operationsService.${name}`;
          if (!inv.serviceCalls[key]) out.fail.push(`map: backend call \`${name}\` is no longer called from OceanTransport/`);
        }
      }
    });
  }
  out.info.push(`map: ${checked} handler/backend references checked`);
}
checkMap();

if (args.has('--record')) {
  writeJson(BEFORE, inv);
  report();
  console.log(`\nRecorded ${BEFORE}`);
  process.exit(out.fail.length ? 1 : 0);
}

const before = readJson(BEFORE);
if (!before) { console.error(`No baseline at ${BEFORE}. Run with --record first.`); process.exit(2); }
writeJson(AFTER, inv);

// ---- 2. compare with the "before" baseline ---------------------------------------------------
const diffCounts = (section, a, b, onMissing, onChanged, onNew) => {
  for (const k of Object.keys(a)) {
    if (!(k in b)) onMissing(k);
    else if (a[k] !== b[k]) onChanged(k, a[k], b[k]);
  }
  for (const k of Object.keys(b)) if (!(k in a)) onNew(k, b[k]);
};

// top-level declarations: same name + byte-identical text (wherever the file is now)
for (const [name, v] of Object.entries(before.topLevel)) {
  const plain = name.split('@')[0];
  const now = inv.topLevel[name] || Object.entries(inv.topLevel).find(([n, x]) => n.split('@')[0] === plain && x.hash === v.hash)?.[1];
  if (!now) out.fail.push(`top-level \`${name}\` (was ${v.file}:${v.line}) is gone`);
  else if (now.hash !== v.hash) (ALLOW_CHANGED.has(plain) ? out.warn : out.fail).push(`top-level \`${name}\` text changed (was ${v.file}:${v.line}, now ${now.file}:${now.line})`);
  else if (now.file !== v.file) out.info.push(`top-level \`${name}\` moved ${v.file} -> ${now.file}`);
}
for (const name of Object.keys(inv.topLevel)) {
  const plain = name.split('@')[0];
  if (!Object.keys(before.topLevel).some((n) => n.split('@')[0] === plain)) out.info.push(`new top-level \`${name}\` in ${inv.topLevel[name].file}`);
}

diffCounts('functions', before.functions, inv.functions,
  (k) => out.fail.push(`function/handler \`${k}\` no longer declared (was ${before.where[k]})`),
  (k, a, b) => out.warn.push(`function/handler \`${k}\` declared ${a}x before, ${b}x now`),
  (k) => out.info.push(`new function \`${k}\` at ${inv.where[k]}`));

diffCounts('serviceCalls', before.serviceCalls, inv.serviceCalls,
  (k) => out.fail.push(`backend call ${k} disappeared (was ${before.where[k]})`),
  (k, a, b) => out.fail.push(`backend call ${k}: ${a} call sites before, ${b} now`),
  (k) => out.fail.push(`NEW backend call ${k} at ${inv.where[k]}`));

const wiringBucket = STRICT ? out.fail : out.warn;
diffCounts('jsxWiring', before.jsxWiring, inv.jsxWiring,
  (k) => wiringBucket.push(`JSX wiring gone: ${k}`),
  (k, a, b) => wiringBucket.push(`JSX wiring count ${a} -> ${b}: ${k}`),
  (k) => wiringBucket.push(`JSX wiring new: ${k}`));

diffCounts('literals', before.literals, inv.literals,
  (k) => out.fail.push(`UI text/literal gone: ${JSON.stringify(k).slice(0, 120)}`),
  (k, a, b) => (b < a ? out.fail : (STRICT ? out.fail : out.warn)).push(`UI text/literal count ${a} -> ${b}: ${JSON.stringify(k).slice(0, 120)}`),
  (k) => (STRICT ? out.fail : out.warn).push(`UI text/literal new: ${JSON.stringify(k).slice(0, 120)}`));

report();
process.exit(out.fail.length ? 1 : 0);

function report() {
  const files = Object.keys(inv.files).length;
  console.log(`FCL static check — ${files} files, ${Object.keys(inv.functions).length} functions, ` +
    `${Object.keys(inv.serviceCalls).length} backend calls, ${Object.keys(inv.jsxWiring).length} JSX wirings`);
  const show = (label, arr, max = 60) => {
    if (!arr.length) return;
    console.log(`\n${label} (${arr.length})`);
    arr.slice(0, max).forEach((m) => console.log(`  - ${m}`));
    if (arr.length > max) console.log(`  ... ${arr.length - max} more (see snapshots/after/static-inventory.json)`);
  };
  show('FAIL', out.fail);
  show('WARN', out.warn);
  show('INFO', out.info, 15);
  console.log(`\nSTATIC: ${out.fail.length ? 'FAIL' : 'PASS'} (${out.fail.length} fail, ${out.warn.length} warn)`);
}
