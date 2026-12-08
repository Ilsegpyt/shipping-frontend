import { cloneElement, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Ctx, apiError } from "./appContext.js";
import customsClearanceService, { getAllowedCustomsReportTypes } from "../../../services/customsClearanceService";
import { useAuth } from "../../../auth/AuthContext";
import { emptyDashFilter, makeFilter, makeFmt, rulesJsonOf } from "./lib/format.js";
import C from "./lib/core.js";


const STATUS = { open: "Open", closed: "Closed" };
// Open Ocean Import pages come from the API ordered by ETA; the page sort follows that by default.
const openFilter = (k) => (k === "OceanImport" ? { ...makeFilter(), sort: "etaDate", dir: "asc" } : makeFilter());
const NO_ROWS = [];
const emptyTable = () => ({ items: [], totalCount: 0, loading: false, error: "" });
const ENTRY_DRAFT_KINDS = ["OceanImport", "OceanExport", "Domestic"];
const ENTRY_DRAFT_KEY = (k) => `customs_entry_draft_${k}`;
function loadEntryDrafts() {
  const out = {};
  for (const k of ENTRY_DRAFT_KINDS) {
    try {
      const d = JSON.parse(localStorage.getItem(ENTRY_DRAFT_KEY(k)) || "null");
      if (d && typeof d === "object") out[k] = d;
    } catch {
      // ignore a broken draft
    }
  }
  return out;
}
const emptyLookups = () => ({ clients: [], ports: [], shippingLines: [], terminals: [], containerTypes: [], clearanceTypes: [], certificationTypes: [], loaded: false, error: "" });


/**
 * Single store for the Customs Clearance page.
 * The open table and the closed archive are pages from the API (server-side paging & search).
 */
export function AppProvider({ children, initialView = "entry" }) {
  const [lang, setLang] = useState("en");
  const [theme, setTheme] = useState("light");
  const [rootEl, setRootEl] = useState(null); // .ccl-root element; portals render inside it so scoped CSS applies
  const [view, setView] = useState(initialView);
  useEffect(() => {
    setView(initialView);
  }, [initialView]);
  // Reports this user may open (report-scope permissions; Super Admin = all). Every tab, request and default
  // follows this list so a scoped executive never asks the API for a report it would refuse (403).
  const { user } = useAuth();
  const allowedReportTypes = useMemo(() => getAllowedCustomsReportTypes(user), [user]);
  const firstAllowedKind = allowedReportTypes[0] || "";
  const canOceanImport = allowedReportTypes.includes("OceanImport");
  const [kind, setKind] = useState(firstAllowedKind);
  const [closedKind, setClosedKind] = useState(firstAllowedKind);
  // The user (and so the allowed reports) can change after a /me refresh: fall back to the first allowed report.
  const kindAllowed = allowedReportTypes.includes(kind);
  const closedKindAllowed = allowedReportTypes.includes(closedKind);
  useEffect(() => {
    if (!kindAllowed) setKind(firstAllowedKind);
    if (!closedKindAllowed) setClosedKind(firstAllowedKind);
  }, [kindAllowed, closedKindAllowed, firstAllowedKind]);
  const [tables, setTables] = useState({ open: emptyTable(), closed: emptyTable() });
  const [reloadKey, setReloadKey] = useState({ open: 0, closed: 0 });
  // Create-form inputs per report, kept in localStorage ("customs_entry_draft_<kind>") so a refresh does not lose them.
  const [drafts, setDrafts] = useState(loadEntryDrafts);
  useEffect(() => {
    for (const k of ENTRY_DRAFT_KINDS) {
      const d = drafts[k];
      try {
        if (d && Object.values(d).some((v) => String(v ?? "").trim() !== "")) localStorage.setItem(ENTRY_DRAFT_KEY(k), JSON.stringify(d));
        else localStorage.removeItem(ENTRY_DRAFT_KEY(k));
      } catch {
        // storage unavailable: the form still works, it just does not survive a refresh
      }
    }
  }, [drafts]);
  const [filters, setFilters] = useState(() => ({ open: openFilter(firstAllowedKind), closed: makeFilter() }));
  const [selections, setSelections] = useState({ open: new Set(), closed: new Set() });
  const [dashFilter, setDashFilter] = useState(emptyDashFilter);
  const [closedOpen, setClosedOpen] = useState(false);
  const [updatesCtx, setUpdatesCtx] = useState(null); // { scope, id, houseId?, houseNumber? }
  const [dialog, setDialog] = useState(null); // React element
  const [toastState, setToastState] = useState({ msg: "", error: false, on: false });

  const [lookups, setLookups] = useState(emptyLookups);
  // Alerts 1 & 4 (Open Ocean Import): server-side filter of the open table + counts over all open shipments.
  const [alertFilter, setAlertFilterState] = useState(""); // "" | EtaSoon | EtaOverdue | FreeTimeSoon | FreeTimeExpired | Any
  const [alertsSummary, setAlertsSummary] = useState(null);

  // Dashboard: all active shipments (Open + Closed) of the current report, unpaged, loaded only while the
  // dashboard is shown (Data Entry and the archives stay server-side paged). The answer is tagged with the
  // request it belongs to; loading = no answer yet for the current request.
  const [dashKey, setDashKey] = useState(0);
  const [dashAnswer, setDashAnswer] = useState({ key: "", kind: "", items: [], error: "", loadedAt: null });
  const dashRequest = kind + "|" + dashKey;
  useEffect(() => {
    if (view !== "dashboard" || !kindAllowed) return undefined;
    const controller = new AbortController();
    const reportType = kind;
    customsClearanceService
      .getDashboardShipments({ reportType, signal: controller.signal })
      .then((items) => setDashAnswer({ key: dashRequest, kind: reportType, items, error: "", loadedAt: new Date() }))
      .catch((err) => {
        if (err?.code === "ERR_CANCELED" || err?.name === "CanceledError") return;
        setDashAnswer((a) => ({ ...a, key: dashRequest, error: apiError(err, "Could not load the dashboard data.") }));
      });
    return () => controller.abort();
  }, [view, kind, kindAllowed, dashRequest]);
  const refreshDash = useCallback(() => setDashKey((n) => n + 1), []);
  const dashLoading = view === "dashboard" && dashAnswer.key !== dashRequest;
  const dashError = dashAnswer.key === dashRequest ? dashAnswer.error : "";
  // Rows of the current report only (a previous report's rows are never shown under another tab).
  const dashData = dashAnswer.kind === kind ? dashAnswer.items : NO_ROWS;
  const data = useMemo(() => ({ OceanImport: [], OceanExport: [], Domestic: [], [kind]: dashData }), [kind, dashData]);

  // Dropdown sources (clients, ports, shipping lines, terminals), loaded once when the page opens.
  useEffect(() => {
    let alive = true;
    customsClearanceService
      .getLookups()
      .then((data) => alive && setLookups({ ...emptyLookups(), ...data, loaded: true }))
      .catch((err) => alive && setLookups({ ...emptyLookups(), loaded: true, error: apiError(err, "Could not load the dropdown lists.") }));
    return () => {
      alive = false;
    };
  }, []);

  const fmt = useMemo(() => makeFmt(lang, lookups), [lang, lookups]);
  const toastTimer = useRef();
  const requestSeq = useRef({ open: 0, closed: 0 });
  const charts = useRef(new Map()); // chart id -> Chart.js instance (for PDF export)
  const dashSnapshot = useRef(null); // latest dashboard numbers (for PDF / email)

  const toast = useCallback((msg, error = false) => {
    clearTimeout(toastTimer.current);
    setToastState({ msg, error, on: true });
    toastTimer.current = setTimeout(() => setToastState((s) => ({ ...s, on: false })), 5500);
  }, []);

  /* ---------- loading pages from the API ---------- */
  const loadTable = useCallback(async (scope, reportType, f) => {
    const seq = ++requestSeq.current[scope];
    setTables((t) => ({ ...t, [scope]: { ...t[scope], loading: true, error: "" } }));
    try {
      const page = await customsClearanceService.getAll({
        reportType,
        status: STATUS[scope],
        pageNumber: f.page + 1,
        pageSize: f.size,
        search: f.q,
        alert: f.alert,
        rulesJson: f.rulesJson,
        sortBy: f.sort,
        sortDirection: f.dir,
      });
      if (seq !== requestSeq.current[scope]) return; // a newer request already answered
      setTables((t) => ({ ...t, [scope]: { items: page.items || [], totalCount: page.totalCount || 0, loading: false, error: "" } }));
    } catch (err) {
      if (seq !== requestSeq.current[scope]) return;
      setTables((t) => ({ ...t, [scope]: { ...emptyTable(), error: apiError(err, "Could not load shipments.") } }));
    }
  }, []);

  // Quick search, rules, sort, page and page size all go to the server (only the visible fields stay on the client).
  const { q: openQ, page: openPage, size: openSize, sort: openSort, dir: openDir } = filters.open;
  const openRulesJson = rulesJsonOf(filters.open.rules);
  useEffect(() => {
    // The dashboard has its own dataset; the paged open table loads when Data Entry is shown.
    if (view === "dashboard" || view === "supplementary" || !kindAllowed) return undefined;
    // Short delay so typing in the search box or a rule sends one request, not one per key.
    const alert = kind === "OceanImport" ? alertFilter : "";
    const f = { q: openQ, page: openPage, size: openSize, alert, rulesJson: openRulesJson, sort: openSort, dir: openDir };
    const timer = setTimeout(() => loadTable("open", kind, f), openQ || openRulesJson ? 300 : 0);
    return () => clearTimeout(timer);
  }, [view, loadTable, kind, kindAllowed, openQ, openPage, openSize, openRulesJson, openSort, openDir, alertFilter, reloadKey.open]);

  // Alert counts: on load, after every open-table change, when the tab regains focus, and every 5 minutes
  // (so "today" in Cairo moves on if the page stays open past midnight). Ocean Import only: users without
  // that report never request them.
  const loadAlertsSummary = useCallback(async () => {
    if (!canOceanImport) {
      setAlertsSummary(null);
      return;
    }
    try {
      setAlertsSummary(await customsClearanceService.getAlertsSummary());
    } catch {
      setAlertsSummary(null);
    }
  }, [canOceanImport]);
  useEffect(() => {
    loadAlertsSummary();
  }, [loadAlertsSummary, reloadKey.open]);
  useEffect(() => {
    // Focus refreshes only the counts; the 5-minute tick also reloads the open table so row highlights follow.
    const onFocus = () => loadAlertsSummary();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") setReloadKey((r) => ({ ...r, open: r.open + 1 }));
    }, 5 * 60 * 1000);
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [loadAlertsSummary]);

  const { q: closedQ, page: closedPage, size: closedSize, sort: closedSort, dir: closedDir } = filters.closed;
  const closedRulesJson = rulesJsonOf(filters.closed.rules);
  useEffect(() => {
    if (!closedOpen || !closedKindAllowed) return;
    const f = { q: closedQ, page: closedPage, size: closedSize, rulesJson: closedRulesJson, sort: closedSort, dir: closedDir };
    const timer = setTimeout(() => loadTable("closed", closedKind, f), closedQ || closedRulesJson ? 300 : 0);
    return () => clearTimeout(timer);
  }, [loadTable, closedOpen, closedKind, closedKindAllowed, closedQ, closedPage, closedSize, closedRulesJson, closedSort, closedDir, reloadKey.closed]);

  // Rule dropdown values: only what exists in the current tab (report + status), reloaded after every change
  // to that table (create, edit, close, deactivate). No cascading between rules.
  const [filterOptions, setFilterOptions] = useState({ open: null, closed: null });
  useEffect(() => {
    if (!kindAllowed) return undefined;
    const controller = new AbortController();
    customsClearanceService
      .getFilterOptions({ reportType: kind, status: "Open", signal: controller.signal })
      .then((o) => setFilterOptions((s) => ({ ...s, open: o || null })))
      .catch(() => {});
    return () => controller.abort();
  }, [kind, kindAllowed, reloadKey.open]);
  useEffect(() => {
    if (!closedOpen || !closedKindAllowed) return;
    const controller = new AbortController();
    customsClearanceService
      .getFilterOptions({ reportType: closedKind, status: "Closed", signal: controller.signal })
      .then((o) => setFilterOptions((s) => ({ ...s, closed: o || null })))
      .catch(() => {});
    return () => controller.abort();
  }, [closedOpen, closedKind, closedKindAllowed, reloadKey.closed]);

  // Tab badges: one grouped count query (no rows), refreshed whenever the open or closed table reloads.
  // Inactive rows themselves are only fetched by the Inactive archive view, page by page.
  const [counts, setCounts] = useState(null); // { open, closed, inactive } x { oceanImport, oceanExport, domestic, total }
  const [countsKey, setCountsKey] = useState(0);
  const [inactiveVersion, setInactiveVersion] = useState(0); // bumps when a shipment is deactivated (archive cache key)
  const refreshCounts = useCallback(() => setCountsKey((k) => k + 1), []);
  useEffect(() => {
    let alive = true;
    customsClearanceService
      .getCounts()
      .then((c) => alive && setCounts(c))
      .catch(() => alive && setCounts(null));
    return () => {
      alive = false;
    };
  }, [reloadKey.open, reloadKey.closed, inactiveVersion, countsKey]);

  const reload = useCallback((scope) => setReloadKey((r) => ({ ...r, [scope]: r[scope] + 1 })), []);

  /* ---------- API actions: each returns { ok, error } ---------- */
  const run = useCallback(async (call, fallback) => {
    try {
      const value = await call();
      return { ok: true, value };
    } catch (err) {
      // status / data let callers tell a soft-lock conflict (409 { error, lockedByName }) from other errors.
      return { ok: false, error: apiError(err, fallback), status: err?.response?.status, data: err?.response?.data };
    }
  }, []);

  // Puts a freshly read shipment (GET /shipments/{id}) into a table page; alerts come from the list endpoint only.
  const replaceRow = useCallback(
    (scope, row) =>
      row?.id &&
      setTables((t) => ({
        ...t,
        [scope]: { ...t[scope], items: t[scope].items.map((x) => (x.id === row.id ? { ...x, ...row, alerts: x.alerts } : x)) },
      })),
    [],
  );

  const createShipment = useCallback(
    async (payload) => {
      const result = await run(() => customsClearanceService.create(payload), "Could not create the shipment.");
      if (result.ok) reload("open");
      return result;
    },
    [run, reload],
  );

  const updateShipment = useCallback(
    async (id, payload) => {
      const result = await run(() => customsClearanceService.update(id, payload), "Could not save the shipment.");
      if (result.ok) {
        reload("open");
        // Ocean Import closes automatically on the server when the stage reaches port release.
        const stage = payload?.oceanImportDetails?.currentStage ?? payload?.oceanImportDetails?.CurrentStage;
        // A Consolidation closes only when every house is there.
        const houseStages = (payload?.oceanImportDetails?.houses || []).map((h) => h.currentStage);
        if ([stage, ...houseStages].every(C.isAutoCloseStage)) {
          reload("closed");
          result.autoClosed = true;
          toast(fmt.t("Shipment saved and closed automatically (pending port release).", "تم حفظ الشحنة وإغلاقها تلقائيًا (في انتظار الإفراج من الميناء)."));
        }
      }
      return result;
    },
    [run, reload, toast, fmt],
  );

  const closeShipment = useCallback(
    async (id) => {
      const result = await run(() => customsClearanceService.close(id), "Could not close the shipment.");
      if (result.ok) {
        reload("open");
        reload("closed");
      }
      return result;
    },
    [run, reload],
  );

  // Soft delete. The row leaves the open table at once and the badges move by one; the page then reloads to refill.
  const deactivateShipment = useCallback(
    async (row) => {
      const result = await run(() => customsClearanceService.deactivate(row.id), "Could not move the shipment to Inactive.");
      if (!result.ok) return result;
      const scope = row.status === "Closed" ? "closed" : "open";
      setTables((t) => ({
        ...t,
        [scope]: {
          ...t[scope],
          items: t[scope].items.filter((x) => x.id !== row.id),
          totalCount: Math.max(0, (t[scope].totalCount || 0) - 1),
        },
      }));
      const reportKey = { OceanImport: "oceanImport", OceanExport: "oceanExport", Domestic: "domestic" }[row.reportType];
      setCounts((c) => {
        if (!c || !reportKey) return c;
        const move = (bucket, d) => ({ ...bucket, [reportKey]: Math.max(0, (bucket[reportKey] || 0) + d), total: Math.max(0, (bucket.total || 0) + d) });
        return { ...c, [scope]: move(c[scope], -1), inactive: move(c.inactive, 1) };
      });
      setSelections((s) => {
        const n = new Set(s[scope]);
        n.delete(row.id);
        return { ...s, [scope]: n };
      });
      setInactiveVersion((v) => v + 1);
      reload(scope);
      return result;
    },
    [run, reload],
  );

  const getUpdates = useCallback((id, houseId) => run(() => customsClearanceService.getUpdates(id, houseId), "Could not load the updates."), [run]);

  const addUpdate = useCallback(
    async (id, text, houseId) => {
      const result = await run(() => customsClearanceService.addUpdate(id, text, houseId), "Could not add the update.");
      if (result.ok) reload("open");
      return result;
    },
    [run, reload],
  );

  /* ---------- table / filter state ---------- */
  const scopeKind = (scope) => (scope === "closed" ? closedKind : kind);
  const setFilter = (scope, patch) =>
    setFilters((f) => ({ ...f, [scope]: { ...f[scope], ...(typeof patch === "function" ? patch(f[scope]) : patch) } }));
  // Reset brings the open table back to its default sort (ETA ascending for Ocean Import).
  const resetFilter = (scope, k = kind) => {
    setFilters((f) => ({ ...f, [scope]: scope === "open" ? openFilter(k) : makeFilter() }));
    clearSelection(scope);
  };
  const setSelection = (scope, set) => setSelections((s) => ({ ...s, [scope]: set }));
  const clearSelection = (scope) => setSelections((s) => ({ ...s, [scope]: new Set() }));

  const switchKind = (k, scope = "open") => {
    if (!allowedReportTypes.includes(k)) return;
    if (scope === "closed") {
      setClosedKind(k);
      resetFilter("closed");
      return;
    }
    setKind(k);
    resetFilter("open", k);
    setAlertFilterState("");
    setDashFilter(emptyDashFilter());
  };
  // Choosing an alert chip filters the open table from its first page; choosing it again clears it.
  const setAlertFilter = (value) => {
    setAlertFilterState((cur) => (cur === value ? "" : value));
    setFilter("open", { page: 0 });
    clearSelection("open");
  };
  const openClosed = () => {
    setClosedKind(kind);
    resetFilter("closed");
    setClosedOpen(true);
  };

  const dialogSeq = useRef(0);
  // A fresh key per open: every dialog starts with clean local state and focus.
  const openDialog = useCallback((el) => setDialog(cloneElement(el, { key: ++dialogSeq.current })), []);
  const closeDialog = useCallback(() => setDialog(null), []);

  const value = {
    lang, setLang, theme, setTheme, rootEl, setRootEl, view, setView, kind, closedKind, scopeKind, switchKind, allowedReportTypes,
    alertFilter, setAlertFilter, alertsSummary,
    counts, refreshCounts, inactiveVersion, deactivateShipment,
    lookups, data, dashData, dashLoading, dashError, dashLoadedAt: dashAnswer.loadedAt, refreshDash, tables, reload, replaceRow, createShipment, updateShipment, closeShipment, getUpdates, addUpdate,
    drafts, setDrafts,
    filters, setFilter, resetFilter, selections, setSelection, clearSelection, filterOptions,
    dashFilter, setDashFilter, closedOpen, setClosedOpen, openClosed,
    updatesCtx, setUpdatesCtx, dialog, openDialog, closeDialog,
    toast, toastState, fmt, charts, dashSnapshot,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
