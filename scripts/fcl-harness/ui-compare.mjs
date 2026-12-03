// Compare the UI golden-master: snapshots/before/ui-scenarios.json vs snapshots/after/ui-scenarios.json
//   node scripts/fcl-harness/ui-compare.mjs     (exit 1 on any difference)
// Compares, per scenario snapshot: rendered page text, open modal/toast text, the FCL requests sent
// (method + URL + JSON body), downloads / clipboard / mailto side effects, and scenario errors.
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { SNAP_DIR, readJson } from './lib.mjs';

const before = readJson(join(SNAP_DIR, 'before', 'ui-scenarios.json'));
const after = readJson(join(SNAP_DIR, 'after', 'ui-scenarios.json'));
if (!before) { console.log('UI: SKIP (no before/ui-scenarios.json)'); process.exit(2); }
if (!after) { console.log('UI: SKIP (no after/ui-scenarios.json — run the browser replay first, see scripts/fcl-harness/README.md)'); process.exit(2); }

const diffs = [];
const lineDiff = (a = '', b = '') => {
  const A = a.split('\n'); const B = b.split('\n');
  const setB = new Set(B); const setA = new Set(A);
  const gone = A.filter((l) => !setB.has(l)); const added = B.filter((l) => !setA.has(l));
  if (!gone.length && !added.length && A.length === B.length) return A.join('\n') === B.join('\n') ? null : 'same lines, different order';
  return [...gone.slice(0, 8).map((l) => `      - ${l.slice(0, 160)}`), ...added.slice(0, 8).map((l) => `      + ${l.slice(0, 160)}`),
    (gone.length > 8 || added.length > 8) ? `      ... ${gone.length} lines gone, ${added.length} new` : ''].filter(Boolean).join('\n');
};
const key = (s) => `${s.scenario}/${s.label}`;
const bMap = new Map(before.snaps.map((s) => [key(s), s]));
const aMap = new Map(after.snaps.map((s) => [key(s), s]));
for (const [k, b] of bMap) {
  const a = aMap.get(k);
  if (!a) { diffs.push(`${k}: snapshot missing in after run`); continue; }
  if (a.url !== b.url) diffs.push(`${k}: url ${b.url} -> ${a.url}`);
  const t = lineDiff(b.text, a.text); if (t) diffs.push(`${k}: page text differs\n${t}`);
  const o = lineDiff(b.overlays, a.overlays); if (o) diffs.push(`${k}: modal/toast text differs\n${o}`);
  const rq = (s) => s.requests.map((r) => `${r.key} ${r.body == null ? '' : JSON.stringify(r.body)}`);
  if (!isDeepStrictEqual(rq(b), rq(a))) {
    const rb = rq(b); const ra = rq(a);
    diffs.push(`${k}: backend requests differ\n${rb.filter((x) => !ra.includes(x)).map((x) => `      - ${x.slice(0, 220)}`).join('\n')}\n${ra.filter((x) => !rb.includes(x)).map((x) => `      + ${x.slice(0, 220)}`).join('\n')}${rb.length !== ra.length ? `\n      (count ${rb.length} -> ${ra.length})` : ''}`);
  }
}
for (const k of aMap.keys()) if (!bMap.has(k)) diffs.push(`${k}: new snapshot (not in before)`);
const side = (x) => x.side.map(({ scenario, kind, name, size, sha, href, url, text }) => ({ scenario, kind, name, size, sha, href, url, text }));
if (!isDeepStrictEqual(side(before), side(after))) diffs.push(`side effects (downloads/clipboard/mailto) differ:\n      before ${JSON.stringify(side(before)).slice(0, 600)}\n      after  ${JSON.stringify(side(after)).slice(0, 600)}`);
const errs = (x) => x.errors.map((e) => `${e.scenario}: ${e.error}`);
if (!isDeepStrictEqual(errs(before), errs(after))) diffs.push(`scenario errors differ:\n      before ${JSON.stringify(errs(before))}\n      after  ${JSON.stringify(errs(after))}`);
const unrec = (after.requests || []).filter((r) => r.replayed === false);
if (unrec.length) diffs.push(`${unrec.length} request(s) not in the before recording (app asked the backend something new):\n${unrec.slice(0, 10).map((r) => `      ${r.scenario} ${r.key}`).join('\n')}`);

diffs.slice(0, 30).forEach((d) => console.log(`  - ${d}`));
if (diffs.length > 30) console.log(`  ... ${diffs.length - 30} more`);
console.log(`\nUI: ${diffs.length ? 'FAIL' : 'PASS'} (${before.snaps.length} snapshots, ${diffs.length} differences)`);
process.exit(diffs.length ? 1 : 0);
