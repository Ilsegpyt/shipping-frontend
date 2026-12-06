# FCL safety net (before / after the DataEntryTab split)

Proves the FCL (Ocean Transport) screens behave the same after the split. No new npm packages: plain Node (v24) + the
`espree` parser that ships with eslint. The behavior map is `docs/fcl-behavior-map.md`.

| Check | What it compares | File | Before snapshot |
|---|---|---|---|
| Static | every function/handler name, every `operationsService` call site, JSX event wiring (`onClick -> handler`), all UI text, exact text of every top-level declaration (moves allowed), and every name in the behavior map | `static-check.mjs` | `snapshots/before/static-inventory.json` |
| Logic | 265 fixed inputs → outputs of `fclRules`, `fclEngine`, `operationsAdapter`, `tptEngine` (incl. the Excel file content), `constants`, and the pure helpers inside `DataEntryTab.jsx`, `AnalyticsTab.jsx`, `OceanTransportDashboard.jsx` (pulled out by name, so they are found after moving). Clock frozen at 2026-06-15 10:30 UTC, TZ Africa/Cairo | `logic-golden.mjs` | `snapshots/before/logic.json` |
| UI | 59 snapshots from browser scenarios S1–S21 incl. one test shipment create → edit & save → merge 2x20' → unmerge (blocked outside edit, then in edit) + column merge toggle → container update (modal, then details drawer on the merged pair) → lock conflict (fake 409) + draft restore → Delivered → reopen → lock take-over (row shown locked by another user) + save → delete (see `docs/fcl-behavior-map.md` "UI" column): rendered page text, open modal/toast text, every FCL request (method + URL + JSON body), downloads (Excel hash), clipboard / mailto | `ui-harness.inject.mjs`, `ui-compare.mjs` | `snapshots/before/ui-scenarios.json` + `ui-network.json` (local only, real data, git-ignored) |

## After each split stage

```powershell
node scripts/fcl-harness/run-all.mjs
```

Static + Logic run on their own. UI needs the browser replay first (below); without it UI shows `SKIP`.
Exit code 0 = OK, 1 = something changed.

Static check options:
- `--allow-changed=DataEntryTab` — for stages that intentionally rewrite a component's body (e.g. moving state into a hook).
  The text-change becomes a warning; missing handlers / backend calls / UI text still fail.
- `--strict` — also fail on JSX wiring changes and new UI text (use for the pure "move code" stages).

## UI replay (Claude does this in the built-in browser)

Fake answers: `H.fakes` holds one-shot responses (e.g. S17 answers the save PUT with 409 "locked by another user").
They are used in record and replay alike and never reach the backend. A fake with `patch` instead lets the request run and only changes the answer the app sees (S21 marks the test shipment "locked by another user" in the list answer); the raw answer is recorded. App sidebar/nav is ignored in modal snapshots.

1. Start the frontend dev server (`.claude/launch.json` → `frontend`) and the receiver:
   `node scripts/fcl-harness/ui-receiver.mjs` (port 5299, localhost only; serves the recorder and saves results).
   The backend must run too, but only for login: in replay mode **no FCL request reaches the backend** — they are all
   answered from `snapshots/before/ui-network.json`, so the data is identical and nothing is written.
2. Set the browser pane to desktop size first (`resize_window` 1280×800): below 640 px the app hides some text (e.g. the "Ctrl K" hint) and the sidebar floats, which shows up as false differences.
   User logs in. Open `/profile` with a full page load (not the FCL page — its caches must be empty).
3. In the page (javascript tool):
   ```js
   await new Promise((ok, ko) => { const s = document.createElement('script'); s.src = 'http://127.0.0.1:5299/harness.js?t=' + Date.now(); s.onload = ok; s.onerror = ko; document.head.appendChild(s); });
   await __fcl.init('replay');
   window.__fclDone = null;
   __fcl.runAll({ writes: true }).then(r => __fcl.save('after').then(s => { window.__fclDone = { r, s }; }));
   ```
   Poll `window.__fclDone` with short calls (a run takes ~2–3 minutes; keep each tool call under ~30 s).
   Do not save any file in the repo while a run is going (docs included): the dev server reloads the page and the run
   stops halfway. A stopped record run leaves its FCLTEST… shipment active: soft-delete it (S14 never ran).
4. `node scripts/fcl-harness/run-all.mjs`

Re-recording "before" (`__fcl.init('record')` + `save('before')`) hits the real backend and replaces the baseline —
only do it on the unsplit code.

## Self-test of the harness

`FCL_DIR=<copy of OceanTransport> FCL_SNAP_DIR=<copy of snapshots> node scripts/fcl-harness/static-check.mjs` runs the checks
against a modified copy. Done on 2026-12-03: a byte-exact move of `isLockActive` / `parseUtcDate` into a new file passed;
a changed default (lock timeout 10→15), a renamed handler, a removed `takeOverOperation` call and an edited validation
message were all caught.
