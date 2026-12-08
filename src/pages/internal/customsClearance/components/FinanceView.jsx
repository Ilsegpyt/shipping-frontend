import { Fragment, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Anchor,
  Banknote,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  FileSpreadsheet,
  History as HistoryIcon,
  PackageCheck,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  TrendingUp,
  X,
  XCircle,
} from "lucide-react";
import { useAuth } from "../../../../auth/AuthContext";
import customsClearanceService, { CUSTOMS_PERMISSIONS, hasPermission } from "../../../../services/customsClearanceService";
import C from "../lib/core.js";
import { cairoStamp } from "../lib/drawerHelpers.js";
import { clientsText, exportFinanceHistoryExcel, fetchAllFinanceHistory, houseText } from "../lib/financeExportHelper.js";
import { apiError, useApp } from "../appContext.js";

// Customs Finance: Open Ocean Import shipments, Cairo dates. Independent finance requests:
//   Arrival (DTHC, by ETA), one per shipment, and Release (customs release, by ATA + current stage), one per house. Rules live in the API
//   (GET /finance?kind=…&tab=…):
//   Forecast   Arrival: Today <= ETA <= Today + 15 · Release: ATA <= Today <= ATA + 15 and a release stage
//   Request    Arrival: ETA = tomorrow, kept as overdue until a decision · Release: stage "Customs Pricing has been completed…"; plus restored / due deferred
//   Approved   approved from the request list (Screen 3); batch-approve moves them to History (Screen 4)
//   Excluded   deferred to a later date (shown inside the Finance Request tab)
//   Returned   (returnedAtUtc) excluded from Approved Requests by someone else: violet alert until approved or deferred again from the request list
const PAGE_SIZES = [10, 20, 50, 100];
const BASE_CURRENCIES = ["egp", "eur", "usd"];
const CANCELED = (err) => err?.code === "ERR_CANCELED" || err?.name === "CanceledError";

const KINDS = [
  { key: "Arrival", icon: Anchor, en: "Arrival", ar: "الوصول", hintEn: "DTHC · by ETA", hintAr: "DTHC · حسب ميعاد الوصول" },
  { key: "Release", icon: PackageCheck, en: "Release", ar: "الإفراج", hintEn: "Customs release · by ATA & stage", hintAr: "الإفراج الجمركي · حسب الوصول الفعلي والمرحلة" },
];

const TABS = [
  { key: "Forecast", icon: TrendingUp, en: "Forecast", ar: "التوقعات", count: "forecast" },
  { key: "Request", icon: ClipboardList, en: "Finance Request", ar: "طلب التمويل", count: "request" },
  { key: "Approved", icon: CheckCircle2, en: "Approved Requests", ar: "الطلبات المعتمدة", count: "approved" },
  { key: "History", icon: HistoryIcon, en: "History", ar: "السجل", count: "history" },
];

// Release expense types (stored in English as ItemName).
const ITEM_OTHER = "Other";
const ITEM_OPTIONS = [
  { value: "Port / terminal charges", ar: "رسوم الميناء / المحطة" },
  { value: "Shipping line charges", ar: "رسوم الخط الملاحي" },
  { value: "Customs / government fees", ar: "رسوم جمركية / حكومية" },
  { value: "Inspection / other shipment costs", ar: "المعاينة / مصاريف أخرى للشحنة" },
  { value: "Inland transport", ar: "النقل الداخلي" },
  { value: "Storage / demurrage", ar: "الأرضيات / الغرامات" },
  { value: ITEM_OTHER, ar: "أخرى" },
];

const MAX_ITEMS = 50;
const MAX_EXTRAS = 20;

const addDays = (iso, n) => new Date(Date.parse(iso + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const isBase = (code) => BASE_CURRENCIES.includes(code);
// Works for shipment rows (rolled-up totals) and for single items: both carry egp / eur / usd / extraAmounts.
const amountOf = (row, code) => (isBase(code) ? row?.[code] : row?.extraAmounts?.[code]);
const label = (code) => code.toUpperCase();

// Display-only: "REL-20261203-002" -> "REL · 03-Dec-2026 · #002". The stored reference is unchanged.
const REF_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const formatRef = (ref) => {
  const m = /^([A-Z]+)-(\d{4})(\d{2})(\d{2})-(\d+)$/.exec(ref || "");
  if (!m || !REF_MONTHS[Number(m[3]) - 1]) return ref || "";
  return `${m[1]} · ${m[4]}-${REF_MONTHS[Number(m[3]) - 1]}-${m[2]} · #${m[5]}`;
};

export default function FinanceView() {
  const { fmt, lang, toast } = useApp();
  const { t, fmtN, clientName, display } = fmt;
  const ar = lang === "ar";
  const { user } = useAuth();
  const canAct = hasPermission(user, CUSTOMS_PERMISSIONS.financeEdit);

  const [kind, setKind] = useState("Arrival");
  // Each kind keeps its own tab (and Finance Request sub-view).
  const [views, setViews] = useState({ Arrival: { tab: "Forecast", excluded: false }, Release: { tab: "Forecast", excluded: false } });
  const { tab, excluded: excludedView } = views[kind];
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [histRange, setHistRange] = useState({ from: "", to: "" }); // History: approval date (Cairo), inclusive
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [version, setVersion] = useState(0); // bumped after every action and on Refresh
  const [answer, setAnswer] = useState({ key: "", items: [], totalCount: 0, today: "", totals: null, extras: [], error: "" });
  const [counts, setCounts] = useState({ Arrival: null, Release: null });
  const [selected, setSelected] = useState({}); // Approved Requests: id -> row
  const [openItems, setOpenItems] = useState({}); // Release item breakdown: id -> user-toggled open/closed (default: open when <= 3 items)
  const [modal, setModal] = useState(null); // { type: "approve" | "exclude" | "amounts" | "batch", row? }
  const [exporting, setExporting] = useState(false);
  const seq = useRef(0);

  const isHistory = tab === "History";
  const apiTab = tab === "Request" && excludedView ? "Excluded" : tab;
  // A reversed range (From after To) is not sent until it is fixed.
  const rangeInvalid = Boolean(histRange.from && histRange.to && histRange.from > histRange.to);
  const histFrom = rangeInvalid ? "" : histRange.from;
  const histTo = rangeInvalid ? "" : histRange.to;
  const requestKey = [kind, apiTab, page, pageSize, query, isHistory ? `${histFrom}~${histTo}` : "", version].join("|");
  const loading = answer.key !== requestKey;

  // Debounced search (300 ms), back to page 1.
  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  // One page per request (list tab or History); stale requests are aborted and their answers ignored.
  useEffect(() => {
    const mine = ++seq.current;
    const controller = new AbortController();
    const load = isHistory
      ? customsClearanceService.getFinanceHistory({ kind, pageNumber: page, pageSize, search: query, fromDate: histFrom, toDate: histTo, signal: controller.signal })
      : customsClearanceService.getFinance({ kind, tab: apiTab, pageNumber: page, pageSize, search: query, signal: controller.signal });
    load
      .then((res) => {
        if (mine !== seq.current) return;
        setAnswer({
          key: requestKey,
          history: isHistory,
          items: res?.items || [],
          totalCount: res?.totalCount || 0,
          today: res?.today || "",
          totals: res?.totals || null,
          extras: res?.activeExtraCurrencies || [],
          error: "",
        });
      })
      .catch((err) => {
        if (CANCELED(err) || mine !== seq.current) return;
        setAnswer((a) => ({ ...a, key: requestKey, history: isHistory, items: [], totalCount: 0, extras: [], error: apiError(err, "Could not load the finance list.") }));
      });
    return () => controller.abort();
  }, [kind, apiTab, isHistory, page, pageSize, query, histFrom, histTo, requestKey]);

  // Tab badges for both kinds (the kind switcher shows its own counts).
  useEffect(() => {
    const controller = new AbortController();
    Promise.all(
      KINDS.map(({ key }) =>
        customsClearanceService
          .getFinanceCounts({ kind: key, signal: controller.signal })
          .then((c) => [key, c || null])
          .catch(() => [key, null]),
      ),
    ).then((pairs) => {
      if (!controller.signal.aborted) setCounts(Object.fromEntries(pairs));
    });
    return () => controller.abort();
  }, [version]);

  // Escape closes the action popup first (before the page's own Escape handling).
  useEffect(() => {
    if (!modal) return;
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      setModal(null);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [modal]);

  const kindCounts = counts[kind];
  const returnedTotal = (c) => (c?.returnedRequest || 0) + (c?.returnedExcluded || 0);
  const today = answer.today || kindCounts?.today || C.today();
  const switchKind = (k) => {
    setKind(k);
    setPage(1);
    setSelected({});
  };
  const switchTab = (k) => {
    setViews((v) => ({ ...v, [kind]: { tab: k, excluded: false } }));
    setPage(1);
    setSelected({});
  };
  const switchExcluded = (on) => {
    setViews((v) => ({ ...v, [kind]: { ...v[kind], excluded: on } }));
    setPage(1);
  };
  const setHistDate = (key, value) => {
    setHistRange((r) => ({ ...r, [key]: value }));
    setPage(1);
  };
  const refresh = () => {
    setSelected({});
    setVersion((v) => v + 1);
  };

  const done = (message) => {
    setModal(null);
    toast(message);
    refresh();
  };
  const restore = async (row) => {
    try {
      await customsClearanceService.restoreFinance(row.id, kind);
      toast(t("Restored to the finance request list.", "رجعت لقائمة طلب التمويل."));
      refresh();
    } catch (err) {
      toast(apiError(err, "Could not restore the request."), true);
    }
  };

  const exportAll = async () => {
    setExporting(true);
    try {
      const batches = await fetchAllFinanceHistory({ kind, search: query, fromDate: histFrom, toDate: histTo });
      if (!batches.length) {
        toast(t("Nothing to export.", "مفيش حاجة للتصدير."), true);
        return;
      }
      exportFinanceHistoryExcel({ batches, kind, clientName });
    } catch (err) {
      toast(apiError(err, "Could not export the history."), true);
    } finally {
      setExporting(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(answer.totalCount / pageSize));
  const rows = answer.history === isHistory ? answer.items : []; // batches vs shipments: never render the other shape
  const currencies = [...BASE_CURRENCIES, ...answer.extras];
  const date = (v) => (v ? display(v, { key: "etaDate", type: "date" }) : "—");
  const amount = (v) => (v == null ? <span className="text-slate-300">—</span> : Number(v).toLocaleString(ar ? "ar-EG" : "en-US", { minimumFractionDigits: 2 }));
  const daysTo = (eta) => {
    const d = C.days(String(eta).slice(0, 10), today);
    if (!Number.isFinite(d)) return "";
    if (d === 0) return t("today", "النهارده");
    if (d === 1) return t("tomorrow", "بكرة");
    return t(`in ${d} days`, `بعد ${fmtN(d)} يوم`);
  };
  const daysSince = (ata) => {
    const d = -C.days(String(ata).slice(0, 10), today);
    if (!Number.isFinite(d)) return "";
    if (d === 0) return t("arrived today", "وصلت النهارده");
    return t(`day ${d} of 15`, `يوم ${fmtN(d)} من 15`);
  };
  const itemLabel = (name) => (kind === "Arrival" ? "DTHC" : itemText(name, t));
  // Item names of a shipment row (Arrival: always DTHC; Release: one per priced item).
  const itemNames = (r) => (kind === "Arrival" ? ["DTHC"] : (r.items || []).map((i) => itemLabel(i.itemName) || t("(no type)", "(من غير نوع)")));

  const showSelect = tab === "Approved" && canAct;
  const selectedRows = Object.values(selected);
  const pageAllOn = rows.length > 0 && rows.every((r) => selected[r.id]);
  const toggleRow = (r) =>
    setSelected((s) => {
      const next = { ...s };
      if (next[r.id]) delete next[r.id];
      else next[r.id] = r;
      return next;
    });
  const togglePage = () =>
    setSelected((s) => {
      const next = { ...s };
      if (pageAllOn) rows.forEach((r) => delete next[r.id]);
      else rows.forEach((r) => (next[r.id] = r));
      return next;
    });

  const release = kind === "Release";
  const tabNote = {
    Forecast: release
      ? t(
          "Open Ocean Import shipments within 15 days of their ATA whose current stage is in the customs release steps (inspection report → port release), Blue / Green track from the day after ATA, or Yellow track 48 hours after ATA. Shipments approved into History leave this list.",
          "شحنات الوارد البحري المفتوحة خلال 15 يوم من الوصول الفعلي ومرحلتها الحالية ضمن خطوات الإفراج الجمركي (تقرير المعاينة ← الإفراج من الميناء)، أو المسار الأزرق / الأخضر من تاني يوم الوصول، أو المسار الأصفر بعد 48 ساعة من الوصول. الشحنات اللي اتعتمدت في السجل بتخرج من القائمة.",
        )
      : t(
          `Open Ocean Import shipments with ETA from today to ${date(addDays(today, 15))} (15 days ahead). Shipments approved into History leave this list.`,
          `شحنات الوارد البحري المفتوحة اللي ETA بتاعها من النهارده لحد ${date(addDays(today, 15))} (15 يوم). الشحنات اللي اتعتمدت في السجل بتخرج من القائمة.`,
        ),
    Request: excludedView
      ? t("Excluded requests: deferred to a later date. Restore one to send it back to the request list.", "الطلبات المستبعدة: مؤجلة لتاريخ لاحق. استرجع أي طلب علشان يرجع لقائمة الطلبات.")
      : release
        ? t(
            "Shipments whose customs pricing is completed (duties pending approval, awaiting client confirmation, or duties paid). On top in red: deferred requests that are due and restored ones.",
            "الشحنات اللي التثمين الجمركي بتاعها خلص (الرسوم في انتظار الموافقة، أو في انتظار تأكيد العميل، أو اتدفعت). وفوق بالأحمر: الطلبات المؤجلة اللي ميعادها جه والمسترجعة.",
          )
        : t(
            `Shipments arriving tomorrow (${date(addDays(today, 1))}). On top in red: overdue ones without a decision, deferred requests that are due and restored ones.`,
            `الشحنات الواصلة بكرة (${date(addDays(today, 1))}). وفوق بالأحمر: المتأخرة من غير قرار، والطلبات المؤجلة اللي ميعادها جه، والمسترجعة.`,
          ),
    Approved: t(
      "Requests approved from the Finance Request list. Select shipments and Approve to confirm them as one batch into History.",
      "الطلبات اللي اتعتمدت من قائمة طلب التمويل. اختار الشحنات واضغط اعتماد علشان تتأكد كدفعة واحدة وتتنقل للسجل.",
    ),
    History: t(
      "Confirmed approval batches with their reference number and the exact shipments and amounts in each.",
      "دفعات الاعتماد المؤكدة برقمها المرجعي والشحنات والمبالغ اللي فيها بالظبط.",
    ),
  }[tab];

  const leadCols = (showSelect ? 1 : 0) + 4 + (tab === "Request" || tab === "Approved" ? 1 : 0); // columns before "Item"
  const colCount = leadCols + 1 + currencies.length + (canAct ? 1 : 0);

  return (
    <div className="ccl-tw">
      <div className="space-y-4 text-slate-800">
        {/* Hero */}
        <div className="rounded-2xl border border-sky-200 bg-gradient-to-r from-sky-50 via-white to-emerald-50/40 p-5 flex flex-wrap items-center justify-between gap-4 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-sky-100 text-sky-700 flex items-center justify-center shadow-2xs">
              <Banknote size={22} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">{t("Customs Finance", "تمويل التخليص الجمركي")}</h2>
              <p className="text-xs text-slate-500 font-medium">
                {t("Open Ocean Import shipments", "شحنات الوارد البحري المفتوحة")} · {t("Cairo date", "تاريخ القاهرة")}{" "}
                <strong className="text-slate-700">{date(today)}</strong>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={refresh}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold shadow-2xs cursor-pointer transition"
          >
            <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
            {t("Refresh", "تحديث")}
          </button>
        </div>

        {/* Kind switcher: Arrival | Release */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-1.5 rounded-2xl bg-slate-100 border border-slate-200" role="tablist" aria-label={t("Finance kind", "نوع التمويل")}>
          {KINDS.map(({ key, icon: Icon, en, ar: arText, hintEn, hintAr }) => {
            const on = kind === key;
            const c = counts[key];
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => switchKind(key)}
                className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl text-start transition cursor-pointer ${
                  on ? "bg-white shadow-sm ring-1 ring-sky-200" : "hover:bg-white/60"
                }`}
              >
                <span className="flex items-center gap-3">
                  <span className={`w-9 h-9 rounded-xl flex items-center justify-center ${on ? "bg-[#0f4c81] text-white" : "bg-white text-slate-500 border border-slate-200"}`}>
                    <Icon size={18} />
                  </span>
                  <span>
                    <span className={`block text-sm font-bold ${on ? "text-slate-900" : "text-slate-600"}`}>{t(en, arText)}</span>
                    <span className="block text-[11px] text-slate-400 font-medium">{t(hintEn, hintAr)}</span>
                  </span>
                </span>
                {c && (
                  <span className="flex items-center gap-1.5 text-[10.5px] font-semibold">
                    <ReturnedCount n={returnedTotal(c)} t={t} fmtN={fmtN} />
                    <span className="px-2 py-0.5 rounded-full bg-sky-50 text-sky-800 border border-sky-200" title={t("Finance Request", "طلب التمويل")}>
                      {t("Req", "طلب")} {fmtN(c.request)}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200" title={t("Approved Requests", "الطلبات المعتمدة")}>
                      {t("Appr", "معتمد")} {fmtN(c.approved)}
                    </span>
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap items-center gap-2" role="tablist">
          {TABS.map(({ key, icon: Icon, en, ar: arText, count }) => {
            const on = tab === key;
            const n = kindCounts ? kindCounts[count] : null;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => switchTab(key)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl border text-sm font-semibold transition cursor-pointer ${
                  on ? "bg-[#0f4c81] text-white border-[#0f4c81] shadow-sm" : "bg-white text-slate-700 border-slate-200 hover:border-sky-300 hover:bg-sky-50"
                }`}
              >
                <Icon size={15} />
                {t(en, arText)}
                {n != null && (
                  <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${on ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"}`}>{fmtN(n)}</span>
                )}
                {key === "Request" && <ReturnedCount n={returnedTotal(kindCounts)} t={t} fmtN={fmtN} />}
              </button>
            );
          })}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white shadow-xs">
          {/* Toolbar */}
          <div className="p-4 border-b border-slate-100 flex flex-wrap items-center gap-3 justify-between">
            <p className="text-xs text-slate-500 max-w-2xl">{tabNote}</p>
            <div className="flex flex-wrap items-center gap-2">
              {tab === "Request" && (
                <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => switchExcluded(false)}
                    className={`px-3 py-1.5 rounded-lg cursor-pointer transition ${!excludedView ? "bg-white text-sky-800 shadow-2xs" : "text-slate-500 hover:text-slate-700"}`}
                  >
                    {t("Pending", "قيد الطلب")}
                    {kindCounts && <span className="ms-1.5 text-slate-400">{fmtN(kindCounts.request)}</span>}
                    <ReturnedCount n={kindCounts?.returnedRequest} t={t} fmtN={fmtN} className="ms-1.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => switchExcluded(true)}
                    className={`px-3 py-1.5 rounded-lg cursor-pointer transition ${excludedView ? "bg-white text-amber-800 shadow-2xs" : "text-slate-500 hover:text-slate-700"}`}
                  >
                    {t("Excluded / Deferred", "مستبعدة / مؤجلة")}
                    {kindCounts && <span className="ms-1.5 text-slate-400">{fmtN(kindCounts.excluded)}</span>}
                    <ReturnedCount n={kindCounts?.returnedExcluded} t={t} fmtN={fmtN} className="ms-1.5" />
                  </button>
                </div>
              )}
              {showSelect && (
                <button
                  type="button"
                  disabled={!selectedRows.length}
                  onClick={() => setModal({ type: "batch" })}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-2xs disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition"
                >
                  <CheckCircle2 size={14} />
                  {t("Approve", "اعتماد")}
                  {selectedRows.length > 0 && <span className="px-1.5 py-0.5 rounded-full bg-white/20 text-[10.5px]">{fmtN(selectedRows.length)}</span>}
                </button>
              )}
              {isHistory && (
                <div className="inline-flex flex-wrap items-center gap-1.5 text-xs" title={t("Filter by approval date (Cairo)", "فلترة بتاريخ الاعتماد (القاهرة)")}>
                  <span className="font-semibold text-slate-500">{t("Approved", "الاعتماد")}</span>
                  <label className="inline-flex items-center gap-1 text-slate-500">
                    {t("From", "من")}
                    <input
                      type="date"
                      value={histRange.from}
                      max={histRange.to || undefined}
                      onChange={(e) => setHistDate("from", e.target.value)}
                      className={`rounded-xl border bg-white px-2 py-1.5 text-xs outline-none focus:border-sky-500 focus:ring-4 focus:ring-sky-200/70 ${rangeInvalid ? "border-rose-400" : "border-slate-200"}`}
                    />
                  </label>
                  <label className="inline-flex items-center gap-1 text-slate-500">
                    {t("To", "إلى")}
                    <input
                      type="date"
                      value={histRange.to}
                      min={histRange.from || undefined}
                      onChange={(e) => setHistDate("to", e.target.value)}
                      className={`rounded-xl border bg-white px-2 py-1.5 text-xs outline-none focus:border-sky-500 focus:ring-4 focus:ring-sky-200/70 ${rangeInvalid ? "border-rose-400" : "border-slate-200"}`}
                    />
                  </label>
                  {(histRange.from || histRange.to) && (
                    <button
                      type="button"
                      onClick={() => {
                        setHistRange({ from: "", to: "" });
                        setPage(1);
                      }}
                      className="px-2 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-500 hover:text-slate-700 hover:bg-slate-50 cursor-pointer transition"
                    >
                      {t("Clear", "مسح")}
                    </button>
                  )}
                  {rangeInvalid && <span className="text-rose-600">{t("From must be on or before To.", "تاريخ البداية لازم يكون قبل أو يساوي تاريخ النهاية.")}</span>}
                </div>
              )}
              {isHistory && (
                <button
                  type="button"
                  disabled={exporting || !answer.totalCount}
                  onClick={exportAll}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-emerald-200 text-emerald-800 hover:bg-emerald-50 text-xs font-semibold shadow-2xs disabled:opacity-40 cursor-pointer transition"
                >
                  {exporting ? <RefreshCw size={13} className="animate-spin" /> : <FileSpreadsheet size={14} />}
                  {t("Export Excel", "تصدير Excel")}
                </button>
              )}
              <label className="relative">
                <Search size={14} className="absolute top-1/2 -translate-y-1/2 start-3 text-slate-400 pointer-events-none" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={
                    isHistory
                      ? t("Reference #, shipment #, MB/L or approver…", "الرقم المرجعي أو رقم العملية أو البوليصة أو المعتمد…")
                      : t("Shipment #, MB/L, certificate or line…", "رقم العملية أو البوليصة أو الشهادة أو الخط…")
                  }
                  className="w-64 rounded-xl border border-slate-200 bg-white ps-9 pe-3 py-2 text-xs outline-none focus:border-sky-500 focus:ring-4 focus:ring-sky-200/70"
                />
              </label>
            </div>
          </div>

          {/* Currency totals: every list tab */}
          {!isHistory && (
            <div className="p-4 border-b border-slate-100 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3">
              {currencies.map((c) => {
                const v = isBase(c) ? answer.totals?.[c] : answer.totals?.extraTotals?.[c];
                return (
                  <div key={c} className={`p-3 rounded-xl border ${isBase(c) ? "bg-emerald-50/60 border-emerald-100" : "bg-violet-50/60 border-violet-100"}`}>
                    <div className={`text-[11px] font-bold uppercase ${isBase(c) ? "text-emerald-800" : "text-violet-800"}`}>
                      {t("Total", "الإجمالي")} {label(c)}
                    </div>
                    <div className="text-lg font-bold text-slate-800 mt-0.5 tabular-nums">{amount(v)}</div>
                    {v == null && <div className="text-[10.5px] text-slate-400">{t("No amounts yet", "مفيش مبالغ لسه")}</div>}
                  </div>
                );
              })}
            </div>
          )}

          {/* Table / History */}
          <div className="overflow-x-auto">
            {isHistory ? (
              <HistoryList batches={rows} kind={kind} loading={loading} extras={answer.extras} amount={amount} date={date} />
            ) : (
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold text-[11px]">
                    {showSelect && (
                      <th className="py-2.5 px-3 w-8">
                        <input
                          type="checkbox"
                          checked={pageAllOn}
                          onChange={togglePage}
                          disabled={!rows.length}
                          aria-label={t("Select all on this page", "اختيار كل الصفحة")}
                          className="w-4 h-4 accent-emerald-600 cursor-pointer"
                        />
                      </th>
                    )}
                    <th className="py-2.5 px-3 text-start">{t("Shipment #", "رقم العملية")}</th>
                    <th className="py-2.5 px-3 text-start">{t("Client", "العميل")}</th>
                    <th className="py-2.5 px-3 text-start">{t("Shipping Line", "الخط الملاحي")}</th>
                    <th className="py-2.5 px-3 text-start">{release ? t("ATA", "الوصول الفعلي") : t("ETA", "الوصول المتوقع")}</th>
                    {tab === "Request" && <th className="py-2.5 px-3 text-start">{excludedView ? t("Excluded as", "الاستبعاد") : t("Request", "الطلب")}</th>}
                    {tab === "Approved" && <th className="py-2.5 px-3 text-start">{t("Approved", "الاعتماد")}</th>}
                    <th className="py-2.5 px-3 text-start">{t("Item", "البند")}</th>
                    {
                      currencies.map((c) => (
                        <th key={c} className={`py-2.5 px-3 text-end ${isBase(c) ? "" : "text-violet-700"}`}>
                          {label(c)}
                        </th>
                      ))}
                    {canAct && <th className="py-2.5 px-3 text-end">{t("Actions", "الإجراءات")}</th>}
                  </tr>
                </thead>
                <tbody className={`divide-y divide-slate-100 ${loading && rows.length ? "opacity-60" : ""}`}>
                  {loading && !rows.length
                    ? [0, 1, 2, 3].map((i) => (
                        <tr key={i}>
                          <td colSpan={colCount} className="py-2 px-3">
                            <div className="h-6 bg-slate-100 rounded-lg animate-pulse" />
                          </td>
                        </tr>
                      ))
                    : rows.map((r) => {
                        const approvedBadge = r.financeStatus === "Approved" || r.financeStatus === "Disbursed";
                        const names = itemNames(r);
                        // Same rule as the API order: back from Excluded, or Arrival past its day without a decision.
                        const noDecisionOverdue = !release && (!r.financeStatus || r.financeStatus === "Draft") && String(r.etaDate).slice(0, 10) <= today;
                        const priority = tab === "Request" && !excludedView && (noDecisionOverdue || r.financeStatus === "Pending" || r.financeStatus === "Deferred");
                        const multi = release && (r.items || []).length > 1; // per-item breakdown rows below the shipment
                        const open = multi && (openItems[r.id] ?? r.items.length <= 3); // many items start collapsed
                        return (
                          <Fragment key={r.id}>
                          <tr className={`hover:bg-sky-50/40 transition ${selected[r.id] ? "bg-emerald-50/50" : priority ? "bg-rose-50/70" : tab === "Request" && r.returnedAtUtc ? "bg-violet-50/60" : ""}`}>
                            {showSelect && (
                              <td className="py-2.5 px-3">
                                <input
                                  type="checkbox"
                                  checked={!!selected[r.id]}
                                  onChange={() => toggleRow(r)}
                                  aria-label={t("Select shipment", "اختيار الشحنة")}
                                  className="w-4 h-4 accent-emerald-600 cursor-pointer"
                                />
                              </td>
                            )}
                            <td className="py-2.5 px-3 font-bold text-slate-800" dir="auto">
                              {r.shipmentNumber || <span className="text-slate-400 font-normal">—</span>}
                              <HouseTag row={r} t={t} />
                              <div className="text-[10.5px] font-mono font-normal text-slate-400">{r.mbl}</div>
                            </td>
                            <td className="py-2.5 px-3 font-semibold text-slate-700" dir="auto">{clientsText(r, clientName)}</td>
                            <td className="py-2.5 px-3 text-slate-700" dir="auto">{r.shippingLine || <span className="text-slate-300">—</span>}</td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              {release ? (
                                <>
                                  <span className="font-semibold text-slate-800">{date(r.ataDate)}</span>
                                  {r.ataDate && <span className="ms-1.5 text-[10.5px] text-slate-400">{daysSince(r.ataDate)}</span>}
                                  {r.currentStage && (
                                    <div className="text-[10.5px] text-slate-400 max-w-[220px] truncate" dir="auto" title={r.currentStage}>
                                      {r.currentStage}
                                    </div>
                                  )}
                                </>
                              ) : (
                                <>
                                  <span className="font-semibold text-slate-800">{date(r.etaDate)}</span>
                                  <span className="ms-1.5 text-[10.5px] text-slate-400">{daysTo(r.etaDate)}</span>
                                </>
                              )}
                            </td>
                            {tab === "Request" && (
                              <td className="py-2.5 px-3">
                                {r.returnedAtUtc && <ReturnedAlert row={r} t={t} ar={ar} />}
                                <RequestState row={r} t={t} date={date} excludedView={excludedView} ar={ar} release={release} overdue={noDecisionOverdue} />
                              </td>
                            )}
                            {tab === "Approved" && (
                              <td className="py-2.5 px-3 whitespace-nowrap">
                                <div className="font-semibold text-emerald-800">{r.approvedByName || "—"}</div>
                                <div className="text-[10.5px] text-slate-400">{cairoStamp(r.approvedAtUtc, ar)}</div>
                                {r.note && (
                                  <div className="text-[10.5px] text-slate-500 max-w-[220px] truncate" dir="auto" title={r.note}>
                                    {r.note}
                                  </div>
                                )}
                              </td>
                            )}
                            <td className="py-2.5 px-3" dir="auto">
                              {multi ? (
                                <button
                                  type="button"
                                  onClick={() => setOpenItems((s) => ({ ...s, [r.id]: !open }))}
                                  aria-expanded={open}
                                  title={names.join(" · ")}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-semibold bg-indigo-50 text-indigo-800 hover:bg-indigo-100 cursor-pointer transition"
                                >
                                  {open ? <ChevronDown size={12} /> : ar ? <ChevronLeft size={12} /> : <ChevronRight size={12} />}
                                  {t(`${names.length} items`, `${fmtN(names.length)} بنود`)}
                                </button>
                              ) : names.length ? (
                                <span className={`px-2 py-0.5 rounded-md font-semibold ${release ? "bg-indigo-50 text-indigo-800" : "bg-sky-50 text-sky-800"}`}>{names[0]}</span>
                              ) : (
                                <span className="text-slate-300">—</span>
                              )}
                            </td>
                            {
                              currencies.map((c) => (
                                <td key={c} className="py-2.5 px-3 text-end font-semibold tabular-nums">
                                  {amount(amountOf(r, c))}
                                </td>
                              ))}
                            {canAct && (
                              <td className="py-2.5 px-3">
                                <div className="flex items-center justify-end gap-1.5">
                                  {tab === "Forecast" ? (
                                    approvedBadge ? (
                                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">
                                        <CheckCircle2 size={12} />
                                        {t("Approved", "معتمد")}
                                      </span>
                                    ) : (
                                      <AmountsButton t={t} onClick={() => setModal({ type: "amounts", row: r })} />
                                    )
                                  ) : tab === "Approved" ? (
                                    <button
                                      type="button"
                                      onClick={() => setModal({ type: "exclude", row: r })}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-amber-200 bg-white text-amber-800 hover:bg-amber-50 font-semibold cursor-pointer transition"
                                    >
                                      <XCircle size={12} />
                                      {t("Exclude", "استبعاد")}
                                    </button>
                                  ) : excludedView ? (
                                    <button
                                      type="button"
                                      onClick={() => restore(r)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-sky-200 bg-white text-sky-700 hover:bg-sky-50 font-semibold cursor-pointer transition"
                                    >
                                      <RotateCcw size={12} />
                                      {t("Restore", "استرجاع")}
                                    </button>
                                  ) : (
                                    <>
                                      <AmountsButton t={t} onClick={() => setModal({ type: "amounts", row: r })} />
                                      <button
                                        type="button"
                                        onClick={() => setModal({ type: "approve", row: r })}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-semibold cursor-pointer transition"
                                      >
                                        <CheckCircle2 size={12} />
                                        {t("Approve", "اعتماد")}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setModal({ type: "exclude", row: r })}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-amber-200 bg-white text-amber-800 hover:bg-amber-50 font-semibold cursor-pointer transition"
                                      >
                                        <XCircle size={12} />
                                        {t("Exclude", "استبعاد")}
                                      </button>
                                    </>
                                  )}
                                </div>
                              </td>
                            )}
                          </tr>
                          {open &&
                            r.items.map((i) => (
                              <ItemBreakdownRow
                                key={i.id}
                                item={i}
                                name={itemLabel(i.itemName)}
                                leadCols={leadCols}
                                currencies={currencies}
                                amount={amount}
                                trailing={canAct ? 1 : 0}
                                t={t}
                                fmtN={fmtN}
                              />
                            ))}
                          </Fragment>
                        );
                      })}
                </tbody>
              </table>
            )}
            {!loading && answer.error && (
              <p role="alert" className="m-4 px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                {answer.error}
              </p>
            )}
            {!loading && !answer.error && !rows.length && (
              <div className="m-4 py-8 rounded-xl bg-slate-50 border border-dashed border-slate-200 text-center text-xs text-slate-400 italic font-medium">
                {query
                  ? t("Nothing matches this search.", "مفيش نتائج مطابقة للبحث.")
                  : isHistory
                    ? histFrom || histTo
                      ? t("No approval batches in this date range.", "مفيش دفعات اعتماد في الفترة دي.")
                      : t("No approval batches yet.", "مفيش دفعات اعتماد لسه.")
                    : t("No shipments in this list right now.", "مفيش شحنات في القائمة دي دلوقتي.")}
              </div>
            )}
          </div>

          {/* Pager */}
          <div className="p-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span>
              {fmtN(answer.totalCount)} {isHistory ? t("batches", "دفعة") : release ? t("houses", "هاوس") : t("shipments", "شحنة")}
              {showSelect && selectedRows.length > 0 && (
                <span className="ms-2 font-semibold text-emerald-700">
                  · {fmtN(selectedRows.length)} {t("selected", "مختارة")}
                </span>
              )}
            </span>
            <div className="flex items-center gap-2">
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
                className="rounded-lg border border-slate-200 bg-white px-2 py-1"
                aria-label={t("Rows per page", "عدد الصفوف")}
              >
                {PAGE_SIZES.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="w-7 h-7 rounded-lg border border-slate-200 bg-white flex items-center justify-center disabled:opacity-40 cursor-pointer"
                aria-label={t("Previous page", "الصفحة السابقة")}
              >
                {ar ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
              </button>
              <span className="font-semibold text-slate-700">
                {fmtN(page)} / {fmtN(totalPages)}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="w-7 h-7 rounded-lg border border-slate-200 bg-white flex items-center justify-center disabled:opacity-40 cursor-pointer"
                aria-label={t("Next page", "الصفحة التالية")}
              >
                {ar ? <ChevronLeft size={14} /> : <ChevronRight size={14} />}
              </button>
            </div>
          </div>
        </div>
      </div>

      {modal?.type === "approve" && (
        <ApproveModal row={modal.row} kind={kind} onClose={() => setModal(null)} onDone={() => done(t("Approved: moved to Approved Requests.", "اتعتمد واتنقل للطلبات المعتمدة."))} />
      )}
      {modal?.type === "amounts" && (
        <AmountsModal row={modal.row} kind={kind} onClose={() => setModal(null)} onDone={() => done(t("Amounts saved.", "المبالغ اتحفظت."))} />
      )}
      {modal?.type === "exclude" && (
        <ExcludeModal row={modal.row} kind={kind} today={today} fromApproved={tab === "Approved"} onClose={() => setModal(null)} onDone={(msg) => done(msg)} />
      )}
      {modal?.type === "batch" && (
        <BatchApproveModal
          rows={selectedRows}
          kind={kind}
          itemNames={itemNames}
          amount={amount}
          onClose={() => setModal(null)}
          onDone={(batch) =>
            done(
              t(
                `Batch ${formatRef(batch?.referenceNumber)} approved: ${selectedRows.length} request(s) moved to History.`,
                `الدفعة ${formatRef(batch?.referenceNumber)} اتعتمدت: ${fmtN(selectedRows.length)} طلب اتنقل للسجل.`,
              ),
            )
          }
        />
      )}
    </div>
  );
}

/* ---------- excluded from Approved Requests (alert for the Finance Request owner) ---------- */
function ReturnedCount({ n, t, fmtN, className = "" }) {
  if (!n) return null;
  return (
    <span
      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-violet-600 text-white text-[10.5px] font-bold ${className}`}
      title={t("Excluded from Approved Requests", "مستبعدة من الطلبات المعتمدة")}
    >
      <AlertTriangle size={10} />
      {fmtN(n)}
    </span>
  );
}

function ReturnedAlert({ row: r, t, ar }) {
  return (
    <div className="mb-1 space-y-0.5">
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-violet-50 text-violet-700 border border-violet-200 font-semibold">
        <AlertTriangle size={11} />
        {t("Excluded from Approved Requests", "مستبعدة من الطلبات المعتمدة")}
      </span>
      {r.note && (
        <div className="text-[11px] text-violet-800 max-w-[260px] whitespace-pre-wrap break-words" dir="auto">
          {r.note}
        </div>
      )}
      <div className="text-[10.5px] text-slate-500">
        {r.returnedByName || "—"} · {cairoStamp(r.returnedAtUtc, ar)}
      </div>
    </div>
  );
}

/* ---------- request list state column ---------- */
function RequestState({ row: r, t, date, excludedView, ar, release, overdue }) {
  if (excludedView) {
    return (
      <div className="space-y-0.5">
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-semibold">
          <CalendarClock size={11} />
          {t("Deferred to ", "مؤجلة لـ ")}
          {date(r.deferredUntilDate)}
        </span>
        {r.note && !r.returnedAtUtc && (
          <div className="text-[10.5px] text-slate-500 max-w-[260px] truncate" dir="auto" title={r.note}>
            {r.note}
          </div>
        )}
        {!r.returnedAtUtc && (
          <div className="text-[10.5px] text-slate-400">
            {r.updatedByName || "—"} · {cairoStamp(r.updatedAtUtc, ar)}
          </div>
        )}
      </div>
    );
  }
  if (overdue)
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 font-semibold">
        <CalendarClock size={11} />
        {t("Overdue · no decision", "متأخرة · من غير قرار")}
      </span>
    );
  if (r.financeStatus === "Deferred")
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 font-semibold">
        <CalendarClock size={11} />
        {t("Deferred, due ", "مؤجلة، ميعادها ")}
        {date(r.deferredUntilDate)}
      </span>
    );
  // null (no decision) and Draft (amounts saved from Forecast) both read as a new request.
  if (r.financeStatus === "Pending")
    return <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 font-semibold">{t("Restored", "مسترجعة")}</span>;
  return (
    <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold">
      {release ? t("New · pricing completed", "جديد · التثمين خلص") : t("New · arrives tomorrow", "جديد · واصلة بكرة")}
    </span>
  );
}

/* ---------- History (approval batches) ---------- */
function HistoryList({ batches, kind, loading, extras, amount, date }) {
  const { fmt, lang } = useApp();
  const { t, fmtN, clientName } = fmt;
  const ar = lang === "ar";
  const [open, setOpen] = useState({});
  const currencies = [...BASE_CURRENCIES, ...extras];
  const totalOf = (b, c) => (isBase(c) ? b[`total${c[0].toUpperCase()}${c.slice(1)}`] : b.extraTotals?.[c]);
  const release = kind === "Release";

  if (loading && !batches.length)
    return (
      <div className="p-4 space-y-2">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-16 bg-slate-100 rounded-xl animate-pulse" />
        ))}
      </div>
    );

  return (
    <div className={`p-4 space-y-3 ${loading ? "opacity-60" : ""}`}>
      {batches.map((b) => {
        const expanded = !!open[b.id];
        const shown = currencies.filter((c) => totalOf(b, c) != null);
        return (
          <div key={b.id} className="rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
            <div className="p-3.5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0f4c81] text-white font-mono font-bold tracking-wide" title={b.referenceNumber}>{formatRef(b.referenceNumber)}</span>
              <div>
                <div className="text-[10px] text-slate-400">{t("Approved (Cairo)", "الاعتماد (القاهرة)")}</div>
                <div className="font-semibold text-slate-700">{cairoStamp(b.approvedAtUtc, ar)}</div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400">{t("Approved By", "اعتمدها")}</div>
                <div className="font-semibold text-slate-700" dir="auto">{b.approvedByName}</div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400">{t("Shipments", "الشحنات")}</div>
                <div className="font-bold text-slate-800">{fmtN(b.shipmentCount)}</div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {shown.length ? (
                  shown.map((c) => (
                    <span key={c} className={`px-2 py-1 rounded-lg border font-semibold tabular-nums ${isBase(c) ? "bg-emerald-50 border-emerald-100 text-emerald-900" : "bg-violet-50 border-violet-100 text-violet-900"}`}>
                      {label(c)} {amount(totalOf(b, c))}
                    </span>
                  ))
                ) : (
                  <span className="text-slate-400 italic">{t("No amounts", "مفيش مبالغ")}</span>
                )}
              </div>
              <div className="ms-auto flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => exportFinanceHistoryExcel({ batches: [b], kind, clientName, fileTag: b.referenceNumber })}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-emerald-200 bg-white text-emerald-800 hover:bg-emerald-50 font-semibold cursor-pointer transition"
                  title={t("Export this batch to Excel", "تصدير الدفعة دي Excel")}
                >
                  <FileSpreadsheet size={12} />
                  Excel
                </button>
                <button
                  type="button"
                  onClick={() => setOpen((o) => ({ ...o, [b.id]: !o[b.id] }))}
                  aria-expanded={expanded}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 font-semibold cursor-pointer transition"
                >
                  <ChevronDown size={12} className={`transition ${expanded ? "rotate-180" : ""}`} />
                  {expanded ? t("Hide details", "إخفاء التفاصيل") : t("Details", "التفاصيل")}
                </button>
              </div>
              {b.note && (
                <div className="basis-full text-[11px] text-slate-500" dir="auto">
                  <span className="font-semibold text-slate-600">{t("Note:", "ملاحظة:")}</span> {b.note}
                </div>
              )}
            </div>
            {expanded && (
              <div className="border-t border-slate-100 overflow-x-auto bg-slate-50/50">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="text-slate-500 font-bold text-[11px] border-b border-slate-200">
                      <th className="py-2 px-3 text-start">{t("Shipment #", "رقم العملية")}</th>
                      <th className="py-2 px-3 text-start">{t("Client", "العميل")}</th>
                      <th className="py-2 px-3 text-start">{t("Shipping Line", "الخط الملاحي")}</th>
                      <th className="py-2 px-3 text-start">{release ? t("ATA", "الوصول الفعلي") : t("ETA", "الوصول المتوقع")}</th>
                      <th className="py-2 px-3 text-start">{t("Item", "البند")}</th>
                      {currencies.map((c) => (
                        <th key={c} className="py-2 px-3 text-end">
                          {label(c)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(b.items || []).map((i) => {
                      // Lines = the shipment's priced items at approval time; the row itself holds the shipment totals.
                      const lines = i.items || [];
                      const multi = lines.length > 1;
                      const lineName = (l) => (release ? itemText(l.itemName, t) : "DTHC");
                      return (
                        <Fragment key={i.id}>
                          <tr>
                            <td className="py-2 px-3 font-bold text-slate-800" dir="auto">
                              {i.shipmentNumber || "—"}
                              <HouseTag row={i} t={t} />
                              <div className="text-[10.5px] font-mono font-normal text-slate-400">{i.mbl}</div>
                            </td>
                            <td className="py-2 px-3 font-semibold text-slate-700" dir="auto">{clientsText(i, clientName)}</td>
                            <td className="py-2 px-3 text-slate-700" dir="auto">{i.shippingLine || "—"}</td>
                            <td className="py-2 px-3 whitespace-nowrap">{date(i.referenceDate)}</td>
                            <td className="py-2 px-3" dir="auto">
                              {multi ? t(`${lines.length} items`, `${fmtN(lines.length)} بنود`) : (lines[0] && lineName(lines[0])) || (release ? "—" : "DTHC")}
                            </td>
                            {currencies.map((c) => (
                              <td key={c} className="py-2 px-3 text-end font-semibold tabular-nums">
                                {amount(amountOf(i, c))}
                              </td>
                            ))}
                          </tr>
                          {multi &&
                            lines.map((l) => (
                              <ItemBreakdownRow key={l.id} item={l} name={lineName(l)} leadCols={4} currencies={currencies} amount={amount} trailing={0} t={t} fmtN={fmtN} />
                            ))}
                        </Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

const itemText = (name, t) => {
  if (!name) return null;
  const o = ITEM_OPTIONS.find((x) => x.value === name);
  return o ? t(o.value, o.ar) : name;
};

// One priced item under its shipment row (Release with several items): name + its own currency amounts.
function ItemBreakdownRow({ item, name, leadCols, currencies, amount, trailing, t, fmtN }) {
  return (
    <tr className="bg-slate-50/70 text-[11px]">
      <td colSpan={leadCols} className="py-1.5 px-3" />
      <td className="py-1.5 px-3 ps-5 text-slate-600" dir="auto">
        <span className="text-slate-400 me-1">{fmtN(item.ordinal)}.</span>
        {name || <span className="text-slate-400 italic">{t("(no type)", "(من غير نوع)")}</span>}
      </td>
      {currencies.map((c) => (
        <td key={c} className="py-1.5 px-3 text-end tabular-nums text-slate-500">
          {amount(amountOf(item, c))}
        </td>
      ))}
      {trailing > 0 && <td colSpan={trailing} />}
    </tr>
  );
}

/* ---------- popups ---------- */
// "House 2 / 3" on Release rows of a shipment with several houses (each house has its own request).
function HouseTag({ row, t }) {
  const text = houseText(row);
  return text ? (
    <span className="ms-1.5 px-1.5 py-0.5 rounded-md bg-sky-50 text-sky-800 text-[10.5px] font-semibold whitespace-nowrap">
      {t("House", "هاوس")} <bdi>{text}</bdi>
    </span>
  ) : null;
}

function ModalShell({ title, icon, tone, row, wide = false, onClose, children, footer }) {
  const { fmt } = useApp();
  const { t, clientName } = fmt;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        className={`w-full ${wide ? "max-w-3xl" : "max-w-md"} max-h-[90vh] flex flex-col bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className={`px-5 py-4 border-b flex items-center justify-between ${tone}`}>
          <div className="flex items-center gap-2.5">
            {icon}
            <h3 className="text-sm font-bold">{title}</h3>
          </div>
          <button type="button" onClick={onClose} className="w-8 h-8 rounded-full text-slate-400 hover:text-slate-700 hover:bg-white/70 flex items-center justify-center cursor-pointer" aria-label={t("Close", "إغلاق")}>
            <X size={16} />
          </button>
        </div>
        <div className="p-5 space-y-4 text-xs overflow-y-auto">
          {row && (
            <div className="grid grid-cols-2 gap-2.5">
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                <div className="text-[10px] text-slate-400">{t("Shipment #", "رقم العملية")}</div>
                <div className="font-bold text-slate-800" dir="auto">
                  {row.shipmentNumber || "—"}
                  <HouseTag row={row} t={t} />
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                <div className="text-[10px] text-slate-400">{t("Client", "العميل")}</div>
                <div className="font-bold text-slate-800" dir="auto">{clientsText(row, clientName)}</div>
              </div>
            </div>
          )}
          {children}
        </div>
        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex justify-end gap-2">{footer}</div>
      </div>
    </div>
  );
}

const NOTE_CLASS =
  "w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-sky-500 focus:ring-4 focus:ring-sky-200/70";

function CancelButton({ onClick, t }) {
  return (
    <button type="button" onClick={onClick} className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 text-xs font-semibold cursor-pointer">
      {t("Cancel", "إلغاء")}
    </button>
  );
}

function ApproveModal({ row, kind, onClose, onDone }) {
  const { fmt } = useApp();
  const { t } = fmt;
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      await customsClearanceService.approveFinance(row.id, note, kind);
      onDone();
    } catch (err) {
      setError(apiError(err, "Could not approve the request."));
      setBusy(false);
    }
  };

  return (
    <ModalShell
      title={t("Approve finance request", "اعتماد طلب التمويل")}
      icon={<CheckCircle2 size={18} className="text-emerald-600" />}
      tone="bg-emerald-50/70 border-emerald-100 text-emerald-900"
      row={row}
      onClose={onClose}
      footer={
        <>
          <CancelButton onClick={onClose} t={t} />
          <button
            type="button"
            disabled={busy}
            onClick={submit}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer inline-flex items-center gap-1.5"
          >
            {busy && <RefreshCw size={12} className="animate-spin" />}
            {t("Approve", "اعتماد")}
          </button>
        </>
      }
    >
      <p className="text-slate-600">{t("The request moves to Approved Requests and leaves the request list.", "الطلب هيتنقل للطلبات المعتمدة ويخرج من قائمة الطلبات.")}</p>
      <label className="block space-y-1">
        <span className="font-semibold text-slate-600">{t("Note (optional)", "ملاحظة (اختياري)")}</span>
        <textarea rows={2} maxLength={500} dir="auto" value={note} onChange={(e) => setNote(e.target.value)} className={NOTE_CLASS} />
      </label>
      {error && (
        <p role="alert" className="text-rose-700 font-semibold">
          {error}
        </p>
      )}
    </ModalShell>
  );
}

function ExcludeModal({ row, kind, today, fromApproved, onClose, onDone }) {
  const { fmt } = useApp();
  const { t } = fmt;
  const tomorrow = addDays(today, 1);
  const [until, setUntil] = useState(tomorrow);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // Defer is the only way to exclude a request (On hold was removed).
  const submit = async () => {
    if (!until || until < tomorrow) {
      setError(t("Choose a date after today.", "اختار تاريخ بعد النهارده."));
      return;
    }
    setBusy(true);
    setError("");
    try {
      await customsClearanceService.excludeFinance(row.id, { kind, mode: "Defer", deferredUntilDate: until, note });
      onDone(t("Deferred: it returns to the request list on that date.", "اتأجل: هيرجع لقائمة الطلبات في التاريخ ده."));
    } catch (err) {
      setError(apiError(err, "Could not exclude the request."));
      setBusy(false);
    }
  };

  return (
    <ModalShell
      title={t("Exclude from finance request", "استبعاد من طلب التمويل")}
      icon={<XCircle size={18} className="text-amber-600" />}
      tone="bg-amber-50/70 border-amber-100 text-amber-900"
      row={row}
      onClose={onClose}
      footer={
        <>
          <CancelButton onClick={onClose} t={t} />
          <button
            type="button"
            disabled={busy}
            onClick={submit}
            className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer inline-flex items-center gap-1.5"
          >
            {busy && <RefreshCw size={12} className="animate-spin" />}
            {t("Exclude", "استبعاد")}
          </button>
        </>
      }
    >
      <p className="text-slate-600">{t("The request is deferred and comes back to the request list on that date.", "الطلب هيتأجل ويرجع لقائمة الطلبات في التاريخ ده.")}</p>
      {fromApproved && (
        <p className="px-3 py-2 rounded-xl bg-violet-50 border border-violet-200 text-violet-800 font-semibold">
          {t("The Finance Request team will see an alert with your name and the reason (if you enter one).", "المسؤول عن طلب التمويل هيظهرله تنبيه باسمك وبالسبب (لو كتبته).")}
        </p>
      )}
      <label className="block space-y-1">
        <span className="font-semibold text-slate-600">{t("Defer until (Cairo date)", "التأجيل لحد (تاريخ القاهرة)")}</span>
        <div className="flex items-center gap-2">
          <input type="date" min={tomorrow} value={until} onChange={(e) => setUntil(e.target.value)} className={NOTE_CLASS + " max-w-[180px]"} />
          <button type="button" onClick={() => setUntil(tomorrow)} className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 font-semibold cursor-pointer">
            {t("Next request (tomorrow)", "الطلب الجاي (بكرة)")}
          </button>
        </div>
      </label>
      <label className="block space-y-1">
        <span className="font-semibold text-slate-600">{t("Reason (optional)", "السبب (اختياري)")}</span>
        <textarea rows={2} maxLength={500} dir="auto" value={note} onChange={(e) => setNote(e.target.value)} className={NOTE_CLASS} />
      </label>
      {error && (
        <p role="alert" className="text-rose-700 font-semibold">
          {error}
        </p>
      )}
    </ModalShell>
  );
}

/* ---------- batch approval (Approved Requests -> History) ---------- */
function BatchApproveModal({ rows, kind, itemNames, amount, onClose, onDone }) {
  const { fmt } = useApp();
  const { t, fmtN, clientName } = fmt;
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const extras = [...new Set(rows.flatMap((r) => Object.keys(r.extraAmounts || {})))].sort();
  const currencies = [...BASE_CURRENCIES, ...extras];
  const totals = Object.fromEntries(
    currencies.map((c) => {
      const known = rows.map((r) => amountOf(r, c)).filter((v) => v != null);
      return [c, known.length ? known.reduce((a, v) => a + Number(v), 0) : null];
    }),
  );

  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      const batch = await customsClearanceService.approveFinanceBatch({ kind, ids: rows.map((r) => r.id), note });
      onDone(batch);
    } catch (err) {
      setError(apiError(err, "Could not approve the batch."));
      setBusy(false);
    }
  };

  return (
    <ModalShell
      title={t(`Approve ${kind === "Release" ? "Release" : "Arrival"} batch`, `اعتماد دفعة ${kind === "Release" ? "الإفراج" : "الوصول"}`)}
      icon={<CheckCircle2 size={18} className="text-emerald-600" />}
      tone="bg-emerald-50/70 border-emerald-100 text-emerald-900"
      wide
      onClose={onClose}
      footer={
        <>
          <CancelButton onClick={onClose} t={t} />
          <button
            type="button"
            disabled={busy || !rows.length}
            onClick={submit}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer inline-flex items-center gap-1.5"
          >
            {busy && <RefreshCw size={12} className="animate-spin" />}
            {t(`Confirm & approve ${rows.length}`, `تأكيد واعتماد ${fmtN(rows.length)}`)}
          </button>
        </>
      }
    >
      <p className="text-slate-600">
        {t(
          `${rows.length} request(s) will be confirmed under one reference number and move from Approved Requests to History.`,
          `${fmtN(rows.length)} طلب هيتأكد تحت رقم مرجعي واحد ويتنقل من الطلبات المعتمدة للسجل.`,
        )}
      </p>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
        {currencies.map((c) => (
          <div key={c} className={`p-2.5 rounded-xl border ${isBase(c) ? "bg-emerald-50/60 border-emerald-100" : "bg-violet-50/60 border-violet-100"}`}>
            <div className={`text-[10.5px] font-bold uppercase ${isBase(c) ? "text-emerald-800" : "text-violet-800"}`}>
              {t("Total", "الإجمالي")} {label(c)}
            </div>
            <div className="text-base font-bold text-slate-800 tabular-nums">{amount(totals[c])}</div>
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-slate-200 overflow-auto max-h-64">
        <table className="w-full text-xs border-collapse">
          <thead className="sticky top-0 bg-slate-50">
            <tr className="text-slate-500 font-bold text-[11px] border-b border-slate-200">
              <th className="py-2 px-3 text-start">{t("Shipment #", "رقم العملية")}</th>
              <th className="py-2 px-3 text-start">{t("Client", "العميل")}</th>
              <th className="py-2 px-3 text-start">{t("Item", "البند")}</th>
              {currencies.map((c) => (
                <th key={c} className="py-2 px-3 text-end">
                  {label(c)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="py-2 px-3 font-bold text-slate-800" dir="auto">
                  {r.shipmentNumber || "—"}
                  <HouseTag row={r} t={t} />
                  <div className="text-[10.5px] font-mono font-normal text-slate-400">{r.mbl}</div>
                </td>
                <td className="py-2 px-3 font-semibold text-slate-700" dir="auto">{clientsText(r, clientName)}</td>
                <td className="py-2 px-3 max-w-[260px]" dir="auto">{itemNames(r).join(" · ") || "—"}</td>
                {currencies.map((c) => (
                  <td key={c} className="py-2 px-3 text-end font-semibold tabular-nums">
                    {amount(amountOf(r, c))}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <label className="block space-y-1">
        <span className="font-semibold text-slate-600">{t("Note (optional)", "ملاحظة (اختياري)")}</span>
        <textarea rows={2} maxLength={500} dir="auto" value={note} onChange={(e) => setNote(e.target.value)} className={NOTE_CLASS} />
      </label>
      {error && (
        <p role="alert" className="text-rose-700 font-semibold">
          {error}
        </p>
      )}
    </ModalShell>
  );
}

/* ---------- amounts (Forecast and pending Finance Request rows) ---------- */
function AmountsButton({ t, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-sky-200 bg-white text-sky-700 hover:bg-sky-50 font-semibold cursor-pointer transition"
    >
      <Pencil size={12} />
      {t("Amounts", "المبالغ")}
    </button>
  );
}


// Blank = null (no amount). Only 0 or more with up to 2 decimals, like the API validator.
const toAmount = (text) => {
  const v = String(text ?? "").trim();
  return v === "" ? null : Number(v);
};
const validAmount = (text) => String(text ?? "").trim() === "" || /^\d+(\.\d{1,2})?$/.test(String(text).trim());
const CURRENCY_CODE = /^[A-Z0-9]{2,6}$/;

let extraKey = 0;
const newExtra = (code = "", value = "") => ({ key: ++extraKey, code, value });

// One editable item: a Release expense type (known option, or "Other" with a free-text description) and its own amounts.
let itemKey = 0;
const newItem = (src = null, release = true) => {
  const name = src?.itemName || "";
  const known = ITEM_OPTIONS.some((o) => o.value === name);
  return {
    key: ++itemKey,
    choice: !release || !name ? "" : known ? name : ITEM_OTHER,
    custom: release && name && !known ? name : "",
    values: Object.fromEntries(BASE_CURRENCIES.map((c) => [c, src?.[c] == null ? "" : String(src[c])])),
    extras: Object.entries(src?.extraAmounts || {}).map(([code, v]) => newExtra(code, String(v))),
  };
};

function AmountsModal({ row, kind, onClose, onDone }) {
  const { fmt, lang } = useApp();
  const { t, fmtN } = fmt;
  const ar = lang === "ar";
  const release = kind === "Release";
  // Arrival: exactly one DTHC item. Release: the saved items, or one blank item to start with.
  const [items, setItems] = useState(() => {
    const saved = row.items || [];
    if (!release) return [newItem(saved[0], false)];
    return saved.length ? saved.map((s) => newItem(s)) : [newItem()];
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const patchItem = (key, patch) => setItems((list) => list.map((it) => (it.key === key ? { ...it, ...(typeof patch === "function" ? patch(it) : patch) } : it)));
  const setValue = (key, c, v) => patchItem(key, (it) => ({ values: { ...it.values, [c]: v } }));
  const setExtra = (key, eKey, patch) => patchItem(key, (it) => ({ extras: it.extras.map((e) => (e.key === eKey ? { ...e, ...patch } : e)) }));
  const addExtra = (key) => patchItem(key, (it) => ({ extras: [...it.extras, newExtra()] }));
  const removeExtra = (key, eKey) => patchItem(key, (it) => ({ extras: it.extras.filter((e) => e.key !== eKey) }));
  const addItem = () => setItems((list) => [...list, newItem()]);
  const removeItem = (key) => setItems((list) => list.filter((it) => it.key !== key));

  // Live shipment totals = sum across items (only shown for Release with several items).
  const totals = (() => {
    const sums = {};
    for (const it of items) {
      for (const c of BASE_CURRENCIES) {
        if (validAmount(it.values[c]) && it.values[c].trim() !== "") sums[c] = (sums[c] || 0) + Number(it.values[c]);
      }
      for (const e of it.extras) {
        const code = e.code.trim().toUpperCase();
        if (CURRENCY_CODE.test(code) && !isBase(code.toLowerCase()) && e.value.trim() !== "" && validAmount(e.value))
          sums[code] = (sums[code] || 0) + Number(e.value);
      }
    }
    return sums;
  })();
  const totalCodes = [...BASE_CURRENCIES.filter((c) => totals[c] != null), ...Object.keys(totals).filter((c) => !isBase(c)).sort()];
  const money = (v) => Number(v).toLocaleString(ar ? "ar-EG" : "en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const submit = async () => {
    const payload = [];
    for (const [index, it] of items.entries()) {
      const prefix = release && items.length > 1 ? t(`Item ${index + 1}: `, `البند ${fmtN(index + 1)}: `) : "";
      const fail = (en, arText) => {
        setError(prefix + t(en, arText));
        return false;
      };

      const bad = BASE_CURRENCIES.filter((c) => !validAmount(it.values[c]));
      if (bad.length)
        return fail(`Enter 0 or more with up to 2 decimals: ${bad.map(label).join(", ")}.`, `اكتب رقم 0 أو أكبر وبحد أقصى رقمين عشريين: ${bad.map(label).join("، ")}.`);

      // Extra currencies: skip fully empty rows; otherwise both code and amount are required.
      // A code can appear once per item; other items of the same shipment may use it too.
      const filled = it.extras.map((e) => ({ code: e.code.trim().toUpperCase(), value: e.value.trim() })).filter((e) => e.code || e.value);
      const seen = new Set();
      for (const e of filled) {
        if (!CURRENCY_CODE.test(e.code)) return fail("Currency codes must be 2 to 6 letters or digits (e.g. GBP).", "كود العملة لازم يكون من 2 لـ 6 حروف أو أرقام (مثلاً GBP).");
        if (isBase(e.code.toLowerCase())) return fail(`${e.code} has its own field above.`, `${e.code} ليها خانة خاصة فوق.`);
        if (seen.has(e.code)) return fail(`${e.code} is added twice in this item.`, `${e.code} متضافة مرتين في البند ده.`);
        seen.add(e.code);
        if (e.value === "" || !validAmount(e.value))
          return fail(`Enter an amount (0 or more, up to 2 decimals) for ${e.code}.`, `اكتب مبلغ (0 أو أكبر وبحد أقصى رقمين عشريين) لـ ${e.code}.`);
      }

      const name = release ? (it.choice === ITEM_OTHER ? it.custom.trim() || ITEM_OTHER : it.choice) : "";
      const hasAmounts = BASE_CURRENCIES.some((c) => it.values[c].trim() !== "") || filled.length > 0;
      if (release && !name && !hasAmounts) continue; // a fully blank Release item is simply dropped
      if (release && !name) return fail("Choose the item / expense type.", "اختار البند / نوع المصروف.");

      payload.push({
        itemName: release ? name : null, // Arrival is always DTHC on the server
        ...Object.fromEntries(BASE_CURRENCIES.map((c) => [c, toAmount(it.values[c])])),
        extraAmounts: filled.map((e) => ({ currencyCode: e.code, amount: Number(e.value) })),
      });
    }

    setBusy(true);
    setError("");
    try {
      await customsClearanceService.updateFinanceAmounts(row.id, { kind, items: payload });
      onDone();
    } catch (err) {
      setError(apiError(err, "Could not save the amounts."));
      setBusy(false);
    }
  };

  return (
    <ModalShell
      title={t("Finance amounts", "مبالغ التمويل")}
      icon={<Banknote size={18} className="text-sky-600" />}
      tone="bg-sky-50/70 border-sky-100 text-sky-900"
      row={row}
      wide={release}
      onClose={onClose}
      footer={
        <>
          <CancelButton onClick={onClose} t={t} />
          <button
            type="button"
            disabled={busy}
            onClick={submit}
            className="px-4 py-2 rounded-xl bg-[#0f4c81] hover:bg-[#0c3c66] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer inline-flex items-center gap-1.5"
          >
            {busy && <RefreshCw size={12} className="animate-spin" />}
            {t("Save", "حفظ")}
          </button>
        </>
      }
    >
      {!release && (
        <div className="flex items-center gap-2 text-slate-600">
          <span className="font-semibold">{t("Item", "البند")}:</span>
          <span className="px-2 py-0.5 rounded-md bg-sky-50 text-sky-800 font-semibold">DTHC</span>
        </div>
      )}

      <p className="text-slate-600">
        {release
          ? t(
              "Each item has its own amounts; leave a field blank for no amount. The total is the sum of the items.",
              "كل بند ليه مبالغه الخاصة؛ سيب الخانة فاضية لو مفيش مبلغ. الإجمالي هو مجموع البنود.",
            )
          : t("Leave a field blank for no amount.", "سيب الخانة فاضية لو مفيش مبلغ.")}
      </p>

      <div className="space-y-3">
        {items.map((it, index) => (
          <div key={it.key} className={release ? "rounded-xl border border-slate-200 bg-slate-50/40 p-3 space-y-2.5" : "space-y-2.5"}>
            {release && (
              <div className="flex items-start gap-2">
                <span className="mt-2 w-6 h-6 shrink-0 rounded-full bg-indigo-50 text-indigo-800 font-bold flex items-center justify-center">{fmtN(index + 1)}</span>
                <div className="flex-1 space-y-1.5">
                  <label className="block space-y-1">
                    <span className="font-semibold text-slate-600">{t("Item / Expense Type", "البند / نوع المصروف")}</span>
                    <select value={it.choice} onChange={(e) => patchItem(it.key, { choice: e.target.value })} className={NOTE_CLASS}>
                      <option value="">{t("Select expense type", "اختار نوع المصروف")}</option>
                      {ITEM_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>
                          {t(o.value, o.ar)}
                        </option>
                      ))}
                    </select>
                  </label>
                  {it.choice === ITEM_OTHER && (
                    <input
                      type="text"
                      maxLength={150}
                      dir="auto"
                      value={it.custom}
                      onChange={(e) => patchItem(it.key, { custom: e.target.value })}
                      placeholder={t("Describe the item (optional)", "اكتب وصف البند (اختياري)")}
                      className={NOTE_CLASS}
                    />
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => removeItem(it.key)}
                  className="mt-6 w-8 h-8 shrink-0 rounded-lg border border-rose-200 bg-white text-rose-600 hover:bg-rose-50 flex items-center justify-center cursor-pointer"
                  aria-label={t("Remove item", "حذف البند")}
                  title={t("Remove item", "حذف البند")}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            )}

            <div className="grid grid-cols-3 gap-2.5">
              {BASE_CURRENCIES.map((c) => (
                <label key={c} className="block space-y-1">
                  <span className="font-semibold text-slate-600">{label(c)}</span>
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.01"
                    dir="ltr"
                    value={it.values[c]}
                    onChange={(e) => setValue(it.key, c, e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && submit()}
                    className={NOTE_CLASS + " tabular-nums"}
                  />
                </label>
              ))}
            </div>

            {it.extras.length > 0 && (
              <div className="space-y-2">
                {it.extras.map((e) => (
                  <div key={e.key} className="flex items-center gap-2">
                    <input
                      type="text"
                      maxLength={6}
                      dir="ltr"
                      value={e.code}
                      onChange={(ev) => setExtra(it.key, e.key, { code: ev.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "") })}
                      placeholder={t("Code (GBP)", "الكود (GBP)")}
                      aria-label={t("Currency code", "كود العملة")}
                      className={NOTE_CLASS + " max-w-[110px] font-mono uppercase"}
                    />
                    <input
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="0.01"
                      dir="ltr"
                      value={e.value}
                      onChange={(ev) => setExtra(it.key, e.key, { value: ev.target.value })}
                      placeholder="0.00"
                      aria-label={t("Amount", "المبلغ")}
                      className={NOTE_CLASS + " tabular-nums"}
                    />
                    <button
                      type="button"
                      onClick={() => removeExtra(it.key, e.key)}
                      className="w-8 h-8 shrink-0 rounded-lg border border-rose-200 bg-white text-rose-600 hover:bg-rose-50 flex items-center justify-center cursor-pointer"
                      aria-label={t("Remove currency", "حذف العملة")}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}
            <button
              type="button"
              disabled={it.extras.length >= MAX_EXTRAS}
              onClick={() => addExtra(it.key)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-dashed border-violet-300 bg-violet-50/50 text-violet-700 hover:bg-violet-50 font-semibold cursor-pointer transition disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Plus size={12} />
              {t("Add Currency", "إضافة عملة")}
            </button>
          </div>
        ))}

        {release && !items.length && (
          <div className="py-4 rounded-xl bg-slate-50 border border-dashed border-slate-200 text-center text-slate-400 italic">
            {t("No items: saving clears these amounts.", "مفيش بنود: الحفظ هيمسح المبالغ دي.")}
          </div>
        )}
      </div>

      {release && (
        <button
          type="button"
          disabled={items.length >= MAX_ITEMS}
          onClick={addItem}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-dashed border-indigo-300 bg-indigo-50/50 text-indigo-700 hover:bg-indigo-50 font-semibold cursor-pointer transition disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <Plus size={12} />
          {t("Add Item", "إضافة بند")}
        </button>
      )}

      {release && items.length > 1 && (
        <div className="p-3 rounded-xl border border-emerald-100 bg-emerald-50/60">
          <div className="text-[10.5px] font-bold uppercase text-emerald-800 mb-1">{t("Total", "الإجمالي")}</div>
          {totalCodes.length ? (
            <div className="flex flex-wrap gap-1.5">
              {totalCodes.map((c) => (
                <span key={c} className="px-2 py-1 rounded-lg bg-white border border-emerald-100 font-semibold tabular-nums text-slate-800">
                  {label(c)} {money(totals[c])}
                </span>
              ))}
            </div>
          ) : (
            <span className="text-slate-400 italic">{t("No amounts yet", "مفيش مبالغ لسه")}</span>
          )}
        </div>
      )}

      {error && (
        <p role="alert" className="text-rose-700 font-semibold">
          {error}
        </p>
      )}
    </ModalShell>
  );
}
