# FCL `DataEntryTab.jsx` split plan

Goal: cut `components/DataEntryTab.jsx` (9,393 lines at the start) into small files under `components/dataEntry/`,
like `src/pages/internal/customsClearance/` (`components/`, `components/dialogs/`, `hooks/`, `lib/`).
Behavior must stay identical. Every stage is verified by `scripts/fcl-harness` (see its README) before the next one.

## Rules for every stage

- Move code, don't rewrite it. Same logic, text, classNames, hook order.
- Keep handler names (`handle…`, `open…`, `start…`, `fetch…`) unchanged — the static check tracks them by name.
- Props keep the parent's variable names (`x={x}`), so JSX wiring stays the same.
- JSX extraction is done mechanically (`eslint-scope` free-variable analysis): parent variables → props,
  module imports → re-imported in the new file. The script refuses blocks that assign to parent variables.
- Verify: `run-all.mjs --allow-changed=DataEntryTab` (STATIC + LOGIC), `npm run build`, `npm run lint` (no new errors),
  and the UI replay (59 snapshots) whenever rendering changes.

## Shape of the file (after stage 2)

| Lines (approx.) | Part |
|---|---|
| 1–60 | imports |
| 60–3530 | component body: ~62 `useState`, 16 `useEffect`, memos and handlers |
| 3537–3900 | 1. new-operation form (Import/Export only) |
| 3901–4040 | 2. direction tabs + action strip |
| 4040–4437 | 3. search + filters toolbar, 4. counter / pagination |
| 4438–6880 | 5. grid area: FCL tab, Customs suggestions, Inactive view, Delivered view, active table (`renderedRows` ≈ 1,600 lines) |
| 6880–7070 | modal/drawer call sites, datalists |

## Stages (lowest risk first)

| # | Stage | Kind | Risk | UI replay? |
|---|---|---|---|---|
| 1 | Top-level helpers → `dataEntry/` (done, `765330d`) | pure move | very low | no |
| 2 | **Modals & drawers → components** (this stage): `PairMergePromptModal`, `UpdatesModal`, `ReopenOperationModal`, `DeleteOperationModal`, `SaveConflictModal`, `ContainerCountModal`, `StatusHistoryDrawer`, `InactiveDetailsDrawer`, `DeliveredDetailsDrawer`, `ActiveDetailsDrawer`, `InternalToast` | JSX → component | low | yes |
| 3 | Archive views → `InactiveOperationsView` (≈330 lines) and `DeliveredOperationsView` (≈300 lines), plus the two `<datalist>` blocks → `LookupDatalists` (done; file 7,076 → 6,449 lines) | JSX → component | low | yes |
| 4 | Top strip: `DirectionTabsBar` (section 2) and `FiltersToolbar` (sections 3–4) (done; 6,449 → 5,966 lines) | JSX → component | low–medium (many filter props) | yes |
| 5 | `NewOperationForm` (section 1, ≈360 lines) (done; 5,966 → 5,641 lines) | JSX → component | medium (form refs, `FastDateInput`/`FastTimeInput`, keyboard focus) | yes |
| 6 | (done; 5,641 → 5,270 lines: `lib/lookupOptions.js`, `lib/shipmentList.js`) Pure derived data → `dataEntry/lib/`: lookup option builders (`customerOptions` … `transporterOptions` bodies), `isShipmentMatch`, `exportArchiveFilter`, grouping/filter/pagination math (`groupedShipments`, `filteredShipments`, `pagePairedDeduction`, `paginatedShipments`) as plain functions called from the same `useMemo`s | logic move | medium | yes (+ LOGIC cases already pull helpers by name) |
| 7 | Hooks, one per stage, each keeping its hook calls in the same order inside the hook: | state + handlers → custom hook | medium–high | yes |
| 7a | (done; 5,270 → 5,116 lines) `useServerPaging` — `isServerSide`, `serializeFilters`, `fetchSeqRef`, `clearTabPagesCache`, `fetchServerPage` + their effects | | | |
| 7b | (done; 5,116 → 4,900 lines: `useStatusHistory` + `useArchiveDetails`; the active drawer moves with 7d because it is interleaved with the updates modal) `useStatusHistory` + `useDetailsDrawers` — `openStatusHistoryModal/ForOp`, `handleOpenDeliveredDetails`, `handleOpenDeletedDetails`, `openActiveDetailDrawer`, `closeActiveDetailDrawer` | | | |
| 7c | (done; 4,900 → 4,767 lines; the 4 delete states stay in the parent because the `useArchiveDetails()` call sits between them and the handlers) `useReopenDelete` — `openDeleteModal`, `handleConfirmDelete`, `openReopenModal(ForOp)`, `handleConfirmReopen`, `handleStatusToggle` | | | |
| 7d | (done; 4,767 → 4,574 lines. State, refs, the 2 effects and `closeActiveDetailDrawer` → `useContainerUpdates()` in the same place (hook order unchanged); the 5 plain handlers incl. `openActiveDetailDrawer` → `createContainerUpdateActions(...)`, called after `activeExportRows` because they read `isDeliveredTab` / `activeImportRows` / `activeExportRows`, which are declared later; no React hooks inside) `useContainerUpdates` — `openUpdatesModal`, `persistContainerUpdate`, `handleAddUpdate`, `handleDrawerAddUpdate` | | | |
| 7e | (done; 4,558 → 4,379 lines. `pairPromptModal` state → `usePairMerge()` in place; the 9 handlers incl. `checkDuplicateCarOn20` → `createPairMergeActions(...)`, called after `activeExportRows`, same pattern as 7d. `selectedOps` / `mergedCols` states stay in the parent) `usePairMerge` — `toggleSelectOp`, `toggleUnmerge`, `handleMergePair`, `handleUnmergePair`, `handleMob/Car/Driver/MergedColChange` | | | |
| 7f | (done; 4,379 → 4,068 lines. `isEmailLoading` / `isExportExcelLoading` states → `useExportEmail()` in place; the 3 handlers → `createExportEmailActions(...)`, called where the email/export handlers were (after `rows`). `copyShipmentRowsToClipboard` is now declared after `handleCopyConflictData`, which only calls it on click, so that is safe) `useExportEmail` — `copyShipmentRowsToClipboard`, `handleEmailItClick`, `handleExportExcelClick` | | | |
| 7g | (done; 4,068 → 3,351 lines. The ref, 5 states and both effects (unload keepalive unlock, 3.5-min heartbeat) → `useShipmentEditLock({ editingShipments })` in place, byte-identical incl. effect deps; the 12 handlers → `createShipmentEditLockActions(...)`, called after the export/email actions because they read `copyShipmentRowsToClipboard`, `user`, `currentUserName`. Heartbeat + unload checked in the browser with a captured timer and stubbed fetch, in replay mode) `useShipmentEditLock` (last, riskiest) — `startEditingShipment`, `cancelEditingShipment`, `handleTakeOverShipment`, `handleCheckAndEditShipment`, `handleSaveShipmentAction`, drafts (`handleRestoreDraft`, `handleDiscardDraft`), conflict (`handleRetryLockAndSave`, `handleCopyConflictData`, `handleDiscardConflictAndRefresh`), lock heartbeat effects | | high (locks, drafts, save payloads) | yes, S11–S14 |
| 8 | (done; 3,351 → 1,642 lines. The `shipRows.map((r, rIdx) => {...})` body → `ShipmentRow` (1,659 lines, 56 props incl. `r`, `rIdx`; outer `key` copied from the `<tr key>`; text identical to the old body apart from indentation), then the `space-y-1` block (top scrollbar + table) → `ActiveShipmentsTable` (61 props). 23 imports that only the row used were removed from the parent. Lint unchanged: 244. `--strict` only flags the `onUpdateCell={onUpdateCell}` prop pass-through as "new JSX wiring") Active table: `ShipmentRow` component for the `renderedRows` map body (≈1,600 lines) and `ActiveShipmentsTable` around it | JSX → component | high (per-row closures, inline edit inputs, focus, keys) | yes |

Why this order:
- Stages 2–5 only move render code; any mistake shows up as a build/lint error or a UI snapshot diff.
- Stage 6 moves pure math that LOGIC + UI already cover.
- Hooks (7) change where state lives; doing them after the JSX is out keeps each diff small. The lock/edit/save hook
  goes last because it has the most side effects and take-over is still not covered by a UI scenario.
- The table row (8) is last: it closes over almost everything, so it is easiest once the hooks have named the pieces.

Not covered by UI scenarios (static wiring only): lock heartbeat (3.5 min interval), unload unlock beacon, discard draft, re-acquire & save,
FCL/customs approve, PDF dashboard. Reopen, merge 2x20', container updates, status toggle, the conflict
modal and draft restore are covered by S15–S18, the details drawer update (pick container, paired partner, close) by S19, unmerge + column merge toggle by S20 (added 2026-12-03), lock take-over (locked badge, refused check, Take Over, edit + save) by S21 (added 2026-12-06).

## Where we stopped (2026-12-03) and how to resume

- Done and committed on `feature/frontend-work` (not pushed): stages 1–7g; 8 done but NOT committed yet. `DataEntryTab.jsx` is 1,642 lines (from 9,393). All planned stages are done.
  UI harness has 59 snapshots (S1–S21); the baseline in `snapshots/before/` (git-ignored) was recorded from the
  original `868f5ed` file and the current code passes it.
- 7f (done): `useExportEmail` (`copyShipmentRowsToClipboard`, `handleEmailItClick`, `handleExportExcelClick` + their
  2 loading states). Export/email is covered by S13.
- 7g (done): `useShipmentEditLock` (edit / lock / take-over / cancel / save / drafts / conflict + heartbeat and unload effects).
  Covered by S11–S14, S17, S21.
- 8 (done): `ShipmentRow` + `ActiveShipmentsTable` (script `fcl-row8.cjs` for the map-callback body, then `fcl-extract-jsx-by-line.cjs`). UI 59/59. Next: the lint cleanup step (agreed with the user, separate from the split).
- Lint after 7g: 244 (224 errors / 20 warnings). The +9 are React Compiler lint rules that now analyze the component
  (before, it bailed out on code that moved to the hook): old `setState` in effects, old `useMemo`s, and `react-hooks/refs`
  on the 4 `create…Actions(...)` calls. The compiler is not in the Vite build, so nothing changes at runtime.
- Extraction scripts (outside the repo, in the session notes folder `side-session-notes/local_363ee724-…/`):
  `fcl-hook7.cjs` (contiguous block → hook, in place), `fcl-hook7d.cjs` (hook in place + plain handlers called later,
  for handlers that read values declared further down), `fcl-hook7f.cjs` (same as 7d but with separate line ranges
  for the hook and the handlers; `--allow-early=<line>` for a use inside a click handler, checked by hand),
  `fcl-analyze6.cjs`, `fcl-stage6.cjs`, `fcl-extract3.cjs`.
  Usage: `node fcl-hook7.cjs "C:/Projects/shipping-frontend" <hookName> <startLine> <endLine> [--write]` (dry run first).
- Per-stage check: `node scripts/fcl-harness/run-all.mjs --allow-changed=DataEntryTab`, `npm run build`,
  `npm run lint` (baseline 215 errors / 20 warnings up to 7f; 224 / 20 after 7g and 8, see above), UI replay at 1280×800 (README). If a recording shows a toast
  difference only, it is timing (slow backend while recording): re-record, don't patch the snapshot.
- To re-record the baseline: put `git show 868f5ed:<DataEntryTab path>` in place, record, then restore the current file.
