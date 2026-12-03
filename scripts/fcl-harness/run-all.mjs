// One command for all FCL safety checks against the saved "before" snapshots:
//   node scripts/fcl-harness/run-all.mjs            (add --strict / --allow-changed=Name to pass to the static check)
// 1. static check   2. logic golden-master   3. UI compare (only if the browser replay saved snapshots/after/ui-scenarios.json)
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { HARNESS_DIR } from './lib.mjs';

const extra = process.argv.slice(2);
const steps = [
  ['STATIC', 'static-check.mjs', extra],
  ['LOGIC', 'logic-golden.mjs', []],
  ['UI', 'ui-compare.mjs', []],
];
const results = [];
for (const [name, file, args] of steps) {
  console.log(`\n=================== ${name} ===================`);
  const r = spawnSync(process.execPath, [join(HARNESS_DIR, file), ...args], { stdio: 'inherit' });
  results.push([name, r.status === 0 ? 'PASS' : r.status === 2 ? 'SKIP' : 'FAIL']);
}
console.log('\n=================== SUMMARY ===================');
results.forEach(([n, s]) => console.log(`  ${n.padEnd(7)} ${s}`));
const failed = results.some(([, s]) => s === 'FAIL');
console.log(failed ? '\nRESULT: FAIL — behavior changed, see above.' : '\nRESULT: OK');
process.exit(failed ? 1 : 0);
