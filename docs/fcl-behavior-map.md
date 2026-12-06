# FCL (Ocean Transport) behavior map

Safety net for splitting `DataEntryTab.jsx` / `OceanTransportDashboard.jsx` / `AnalyticsTab.jsx`.
Every user action and backend call of the FCL screens, with the code that handles it.
Line numbers are from the **before** snapshot (branch `feature/frontend-work`, 2026-12-03). They go stale after the split —
the check script (`scripts/fcl-harness/static-check.mjs`) finds names wherever they move inside `OceanTransport/`.

Rules for the tables (the static check reads them):
- **Handler** column: function names in backticks. Each must still be declared somewhere under `OceanTransport/`.
- **Backend call** column: `operationsService` function names in backticks. Each must still be called from `OceanTransport/`.
- **UI** column: id of the browser scenario that exercises it (`scripts/fcl-harness/ui-scenarios.md`), `—` if not covered.

Paths are relative to `src/pages/internal/operations/OceanTransport/`. `DET` = `components/DataEntryTab.jsx`, `DASH` = `OceanTransportDashboard.jsx`.

## 1. Routes and loading

| # | Action | Handler | Backend call | Where | UI |
|---|---|---|---|---|---|
| 1.1 | Open `/transport/entry` (Data Entry) or `/transport/dashboard` / `/ocean-transport` | `OceanTransportDashboard`, `loadData` | `getCachedLookups`, `getOperationsCounts`, `getAllOperations` | DASH:66, 279 | S1, S8 |
| 1.2 | Refresh data (forced; clears lookups cache) | `loadData` | `clearLookupsCache` | DASH:279 | — |
| 1.3 | Load delivered archive list | `loadDeliveredOperations` | `getDeliveredOperations` | DASH:177 | S5 |
| 1.4 | Load FCL recommendations + approvals | `loadFclData` | `getAllFclApprovals` | DASH:192 | S6 |
| 1.5 | Refresh active operations after inactive/customs change | `refreshActiveOperations` | `getOperationsCounts` | DASH:255 | — |
| 1.6 | Switch Data Entry ⇄ Dashboard view | `switchToView` | `getAllOperations` | DASH:1531 | S8 |
| 1.7 | Toggle language EN/AR | `toggleLang` | — | DASH:130, DET:4329 | S9 |
| 1.8 | Server page of the table (paging, search, rules, sort, tab cache) | `fetchServerPage`, `clearTabPagesCache`, `serializeFilters` | `getPagedOperations` | DET:518, 514, 489 | S1–S5 |
| 1.9 | Filter dropdown values per tab | (effect, no name) | `getFclFilterOptions` | DET:2888 | S1 |
| 1.10 | Customs suggestions badge count | (effect, no name) | `getCustomsSuggestionsCount` | DET:1773 | S1 |
| 1.11 | Keep lock alive while editing (interval) | (effect `interval`) | `lockOperation` | DET:832 | — |
| 1.12 | Warn before leaving with unsaved edits | `handleUnload` | — | DET:797 | — |

## 2. Tabs, search, rules and filters (Data Entry toolbar)

| # | Action | Handler | Backend call | Where | UI |
|---|---|---|---|---|---|
| 2.1 | Tabs: Import / Export / Delivered / Inactive / FCL / Customs Suggestions | `handleTabClick` | — | DET:2489, 4207–4266 | S1–S7 |
| 2.2 | Direction pills All / Import / Export (archives) | (inline) `clearTabPagesCache` | — | DET:4404–4439 | S5 |
| 2.3 | Search box + clear search | (inline setSearchTerm) | `getPagedOperations` | DET:4366 | S2 |
| 2.4 | Rules toolbar: + Rule, AND / OR / NOT, value, sort, clear | `handleSortChange`, `handleClearRules`, `fclRulesJson`, `newFclRule` | `getPagedOperations` | DET:2860, 2864; `components/FclRulesToolbar.jsx`; `fclRules.js` | S3 |
| 2.5 | Archive dropdown filters (client, line, port, …, date range) + Reset | `handleResetFilters` | `getPagedOperations` | DET:3217, 4467, 4691 | S5 |
| 2.6 | Paging Previous / Next / page number | (inline setPage) | `getPagedOperations` | DET:4718, 5058–5095, 5385 | S4 |
| 2.7 | Refresh archive tab | (inline) `fetchServerPage` | `getPagedOperations` | DET:4806, 5141 | — |
| 2.8 | Horizontal scroll / wheel / keyboard on the table | `handleTopScroll`, `handleTableScroll`, `handleTableWheel`, `handleKeyDown`, `scrollTable` | — | DET:2782–2840 | — |

## 3. Create shipment (form at the top of Data Entry)

| # | Action | Handler | Backend call | Where | UI |
|---|---|---|---|---|---|
| 3.1 | Show / hide form | (inline setFormOpen) | — | DET:3857, 4191 | S1 |
| 3.2 | Submit form. Validations: direction must be Import/Export; client required; M/BL (Import) or Booking (Export) required; duplicate M/BL / Booking rejected; container count > 0 (else "set container count" modal) | `handleFormSubmit` | — | DET:2988 | S10 (validation only) |
| 3.3 | Create operation (resolve client / line / port / terminal ids, more validation toasts, POST) | `handleCreateOperation`, `toGuidOrNull` | `createOperation` | DASH:416, 23 | S11 (write) |
| 3.4 | Date / time quick inputs (typed or picker) | `FastDateInput`, `FastTimeInput` | — | DET:117, 240 | — |

## 4. Edit a shipment row (lock → edit → save)

| # | Action | Handler | Backend call | Where | UI |
|---|---|---|---|---|---|
| 4.1 | Edit (check lock then lock) | `handleCheckAndEditShipment`, `startEditingShipment`, `isLockActive` | `lockOperation`, `getOperationById` | DET:1106, 893, 70 | S12 (write), S21 (locked badge; check refused) |
| 4.2 | Take over a lock held by someone else | `handleTakeOverShipment` | `takeOverOperation` | DET:1065 | S21 (write; list answer patched to "locked by another user", check & edit refused by a fake 409 on lock, Take Over, edit + save) |
| 4.3 | Cancel editing (unlock, reload row) | `cancelEditingShipment` | `unlockOperation` | DET:1012 | S12 |
| 4.4 | Cell edits (generic, mobile, car, driver, merged columns, duplicate car on 20') | `onUpdateCell`, `handleUpdateCell`, `handleMobChange`, `handleCarChange`, `handleDriverChange`, `handleMergedColChange`, `checkDuplicateCarOn20` | — | DET:441, 2707–2765, 2678; DASH:645 | S12 |
| 4.5 | Save shipment (re-check lock, then PUT import / export; may create missing port) | `handleSaveShipmentAction`, `handleSaveShipment` | `updateImportOperation`, `updateExportOperation`, `createPort` | DET:1171; DASH:856 | S12 (write) |
| 4.6 | Draft edits: restore / discard | `handleRestoreDraft`, `handleDiscardDraft`, `handleRestoreShipment` | — | DET:1402, 1444; DASH:1294 | S17 (write; draft restore) |
| 4.7 | Save conflict modal: copy as Excel table / discard & view latest / re-acquire & save | `handleCopyConflictData`, `handleDiscardConflictAndRefresh`, `handleRetryLockAndSave`, `copyShipmentRowsToClipboard` | `lockOperation` | DET:1630, 1635, 1461, 1489 | S17 (fake 409; modal + close & refresh) |
| 4.8 | Merge / unmerge 2×20' pair, per-column unmerge | `handleMergePair`, `handleUnmergePair`, `toggleUnmerge` | — | DET:2576, 2645, 2567 | S15 (write; merge), S20 (write; unmerge outside / inside edit, column toggle, save) |
| 4.9 | Container updates (modal and drawer) | `openUpdatesModal`, `handleAddUpdate`, `handleDrawerAddUpdate`, `persistContainerUpdate` | `addContainerUpdate` | DET:2101, 2231, 2274, 2171 | S16 (write; modal), S19 (write; drawer, merged pair) |

## 5. Status, reopen, delete, history

| # | Action | Handler | Backend call | Where | UI |
|---|---|---|---|---|---|
| 5.1 | Change status Open / Delivered | `handleStatusToggle`, `handleToggleStatus` | `deliverOperation`, `reopenOperation` | DET:2031; DASH:688 | S18 (write; → Delivered) |
| 5.2 | Reopen (row, delivered list, delivered details) with reason | `openReopenModal`, `openReopenModalForOp`, `handleConfirmReopen`, `handleReopenOperation` | `reopenOperation` | DET:1973, 1987, 2002; DASH:778 | S18 (write; delivered list) |
| 5.3 | Delete (soft) → Inactive archive | `openDeleteModal`, `handleConfirmDelete`, `handleDeleteOperation` | `deleteOperation` | DET:1905, 1924; DASH:813 | S14 (write) |
| 5.4 | Status history timeline | `openStatusHistoryModal`, `openStatusHistoryForOp`, `resolveUserName` | `getOperationStatusAudits` | DET:2348, 2465 | S7 |

## 6. Details drawers, archives, export and email

| # | Action | Handler | Backend call | Where | UI |
|---|---|---|---|---|---|
| 6.1 | Open active operation details drawer, copy rows, select container | `openActiveDetailDrawer`, `closeActiveDetailDrawer`, `copyShipmentRowsToClipboard` | — | DET:2107, 2129 | S7, S19 (open, select container, close) |
| 6.2 | Delivered: view full details | `handleOpenDeliveredDetails` | `getOperationById` | DET:1827 | S5 |
| 6.3 | Inactive: view full details | `handleOpenDeletedDetails` | `getOperationById` | DET:1866 | S5 |
| 6.4 | Export Excel (selected or all pages → modal → download) | `handleExportExcelClick`, `handleExportExcel` | `getPagedOperations` | DET:3733; DASH:1525; `components/ExportExcelModal.jsx` | S13 |
| 6.5 | Email it (selected or all pages → draft modal) | `handleEmailItClick` | `getPagedOperations` | DET:3638; `components/EmailDraftModal.jsx` | S13 |
| 6.6 | Select rows for export/email | `toggleSelectOp` | — | DET:2558 | S13 |

## 7. FCL recommendations and Customs suggestions tabs

| # | Action | Handler | Backend call | Where | UI |
|---|---|---|---|---|---|
| 7.1 | Compute matches (6 rules: free, line, port, lead, size, dest) | `fclCandidates`, `fclEvaluate` | — | `fclEngine.js` | S6 + logic tests |
| 7.2 | Approve / unapprove a match | `handleApproveClick`, `handleApproveMatch`, `handleUnapproveMatch` | `approveFclSuggestion`, `unapproveFclSuggestion` | `components/FclTab.jsx`:82; DASH:1317, 1477 | — (write) |
| 7.3 | Customs suggestions list / dismiss / approve → creates operation | `fetchList`, `dismiss`, `submit`, `handleApproved`, `handleCustomsOperationCreated` | `getCustomsSuggestions`, `dismissCustomsSuggestion`, `approveCustomsSuggestion` | `components/CustomsSuggestionsTab.jsx`:376, 407, 193; DET:1778 | S6 (read only) |

## 8. Dashboard (Analytics)

| # | Action | Handler | Backend call | Where | UI |
|---|---|---|---|---|---|
| 8.1 | Dashboard Import / Export tab | `handleSelectDashTab` | — | DASH:118, 1606 | S8 |
| 8.2 | KPIs and charts, chart click cross-filter | `AnalyticsTab`, `pickProps`, `tripsOf`, `sizeFamily`, `freeBucketOf`, `getScaleTicks` | — | `components/AnalyticsTab.jsx` | S8 + logic tests |
| 8.3 | Enrich rows (free days, risk buckets, delays) | `enrich` | — | `tptEngine.js`:147 | logic tests |
| 8.4 | Save dashboard PDF / email dashboard | `collectFclDashboard` | — | DASH:1580; `fclDashboardSnapshot.js` | — |
| 8.5 | Data mapping backend → rows | `mapBackendOperationsToFrontend`, `normalizeContainerType`, `cleanDocValue` | — | `operationsAdapter.js` | logic tests |

## Not mapped on purpose
Pure UI state toggles (`setXxx(...)` inline: modals open/close, toasts, menus) are tracked automatically as "JSX wiring" by the static check, not listed here.
