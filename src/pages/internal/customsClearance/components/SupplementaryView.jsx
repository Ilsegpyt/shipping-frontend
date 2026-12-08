import { Fragment, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, FilePlus2, RefreshCw, Search } from "lucide-react";
import customsClearanceService from "../../../../services/customsClearanceService";
import { PAGE_SIZES } from "../lib/format.js";
import { hasHouses } from "../lib/shipmentTypes.js";
import { apiError, useApp } from "../appContext.js";
import SupplementaryEditor from "./SupplementaryEditor.jsx";

const STATUSES = [
  ["Open", "Open", "مفتوحة"],
  ["Closed", "Closed", "مغلقة"],
];
const TH = "px-4 py-2.5 text-start text-[11px] font-bold text-slate-500 whitespace-nowrap";
const TD = "px-4 py-3 whitespace-nowrap";
const ICON_BTN = "w-7 h-7 rounded-lg border border-slate-200 bg-white flex items-center justify-center disabled:opacity-40 cursor-pointer";

/**
 * Supplementary Data: Ocean Import shipments (Open and Closed) whose extra data is entered by a second employee.
 * The list is the same server-side paged list as Data Entry; choosing a shipment opens its editor.
 */
export default function SupplementaryView() {
  const { fmt, lang, allowedReportTypes } = useApp();
  const { t, fmtN, display, clientName } = fmt;
  const ar = lang === "ar";
  const allowed = allowedReportTypes.includes("OceanImport");

  const [openId, setOpenId] = useState(null);
  const [status, setStatus] = useState("Open");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZES[0]);
  const [version, setVersion] = useState(0);
  const [answer, setAnswer] = useState({ key: "", items: [], totalCount: 0, error: "" });

  const requestKey = [status, query, page, pageSize, version].join("|");
  const loading = answer.key !== requestKey;

  useEffect(() => {
    if (search.trim() === query) return undefined;
    const timer = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search, query]);

  useEffect(() => {
    if (!allowed) return undefined;
    const controller = new AbortController();
    customsClearanceService
      .getAll({ reportType: "OceanImport", status, pageNumber: page, pageSize, search: query, signal: controller.signal })
      .then((res) => setAnswer({ key: requestKey, items: res.items || [], totalCount: res.totalCount || 0, error: "" }))
      .catch((err) => {
        if (controller.signal.aborted) return;
        setAnswer({ key: requestKey, items: [], totalCount: 0, error: apiError(err, "Could not load the shipments.") });
      });
    return () => controller.abort();
  }, [allowed, requestKey, status, page, pageSize, query]);

  if (!allowed)
    return (
      <div role="alert" style={{ padding: "48px 24px", textAlign: "center" }}>
        {t("You do not have access to Ocean Import shipments.", "ليس لديك صلاحية على شحنات الوارد البحري.")}
      </div>
    );

  if (openId) return <SupplementaryEditor key={openId} shipmentId={openId} onBack={() => setOpenId(null)} />;

  const totalPages = Math.max(1, Math.ceil(answer.totalCount / pageSize));
  const clientsOf = (r) => {
    const ids = hasHouses(r) ? [...new Set(r.houses.map((h) => h.clientId))] : [r.clientId];
    return clientName(ids[0]) + (ids.length > 1 ? " +" + fmtN(ids.length - 1) : "");
  };
  const acidOf = (r) => (hasHouses(r) ? t(`${r.houses.length} houses`, `${fmtN(r.houses.length)} هاوس`) : r.oceanImportDetails?.acidNumber || "—");

  return (
    <div className="ccl-tw">
      <div className="space-y-4 text-slate-800">
        <div className="rounded-2xl border border-sky-200 bg-gradient-to-r from-sky-50 via-white to-emerald-50/40 p-5 flex flex-wrap items-center justify-between gap-4 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-sky-100 text-sky-700 flex items-center justify-center shadow-2xs">
              <FilePlus2 size={22} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">{t("Supplementary Data", "البيانات التكميلية")}</h2>
              <p className="text-xs text-slate-500 font-medium">
                {t("Ocean Import · choose a shipment to enter its extra data", "الوارد البحري · اختار شحنة علشان تدخل بياناتها التكميلية")}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setVersion((v) => v + 1)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold shadow-2xs cursor-pointer transition"
          >
            <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
            {t("Refresh", "تحديث")}
          </button>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="p-4 border-b border-slate-100 flex flex-wrap items-center gap-3 justify-between">
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 text-xs font-semibold" role="tablist">
              {STATUSES.map(([value, en, arText]) => (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={status === value}
                  onClick={() => {
                    setStatus(value);
                    setPage(1);
                  }}
                  className={`px-4 py-1.5 rounded-lg cursor-pointer transition ${status === value ? "bg-[#0f4c81] text-white shadow-sm" : "text-slate-600 hover:bg-white"}`}
                >
                  {t(en, arText)}
                </button>
              ))}
            </div>
            <label className="relative">
              <Search size={14} className="absolute top-1/2 -translate-y-1/2 start-3 text-slate-400 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t("Search MB/L, ACID, shipment #…", "ابحث بالـ MB/L أو ACID أو رقم الشحنة…")}
                className="w-72 max-w-full rounded-xl border border-slate-200 bg-white ps-8 pe-3 py-2 text-xs outline-none focus:border-sky-500 focus:ring-4 focus:ring-sky-200/70"
              />
            </label>
          </div>

          {answer.error && !loading ? (
            <p role="alert" className="p-8 text-center text-sm text-rose-600">{answer.error}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs" id="supplementaryTable">
                <thead className="bg-slate-50 border-b border-slate-100">
                  <tr>
                    <th className={TH}>MB/L</th>
                    <th className={TH}>{t("Shipment type", "نوع الشحنة")}</th>
                    <th className={TH}>{t("Client", "العميل")}</th>
                    <th className={TH}>ACID</th>
                    <th className={TH}>{t("Shipment #", "رقم الشحنة")}</th>
                    <th className={TH}>ETA</th>
                    <th className={TH} />
                  </tr>
                </thead>
                <tbody className={loading ? "opacity-50" : ""}>
                  {answer.items.map((r) => (
                    <Fragment key={r.id}>
                    <tr onClick={() => setOpenId(r.id)} className="border-t border-slate-200 hover:bg-sky-50/60 cursor-pointer">
                      <td className={TD + " font-bold text-slate-900"}>{r.oceanImportDetails?.mbl || "—"}</td>
                      <td className={TD}>{display(r.shipmentType, { key: "shipmentType" })}</td>
                      <td className={TD + " max-w-[260px] truncate"} title={clientsOf(r)}>{clientsOf(r)}</td>
                      <td className={TD}>{acidOf(r)}</td>
                      <td className={TD}>{r.shipmentNumber || "—"}</td>
                      <td className={TD}>{display(r.oceanImportDetails?.etaDate, { key: "etaDate", type: "date" })}</td>
                      <td className={TD + " text-end"}>
                        <button
                          type="button"
                          className="px-3 py-1.5 rounded-lg border border-sky-200 bg-sky-50 text-sky-800 font-semibold hover:bg-sky-100 cursor-pointer"
                        >
                          {t("Enter data", "إدخال البيانات")}
                        </button>
                      </td>
                    </tr>
                    {hasHouses(r) &&
                      r.houses.map((h, i) => (
                        <tr key={h.id} data-list-house onClick={() => setOpenId(r.id)} className="bg-slate-50/70 text-slate-500 cursor-pointer">
                          <td className="px-4 py-1.5 ps-8 whitespace-nowrap font-semibold text-sky-800">{t(`House ${i + 1}`, `هاوس ${i + 1}`)}</td>
                          <td className="px-4 py-1.5 whitespace-nowrap">{h.factory || ""}</td>
                          <td className="px-4 py-1.5 max-w-[260px] truncate">{clientName(h.clientId)}</td>
                          <td className="px-4 py-1.5 whitespace-nowrap">{h.acidNumber}</td>
                          <td colSpan={3} />
                        </tr>
                      ))}
                    </Fragment>
                  ))}
                  {!answer.items.length && (
                    <tr>
                      <td colSpan={7} className="p-8 text-center text-slate-500">
                        {loading ? t("Loading…", "جاري التحميل…") : t("No shipments found.", "لا توجد شحنات.")}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          <div className="p-3 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
            <span>{fmtN(answer.totalCount)} {t("shipments", "شحنة")}</span>
            <div className="flex items-center gap-2">
              <select
                value={pageSize}
                aria-label={t("Rows per page", "عدد الصفوف")}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
                className="rounded-lg border border-slate-200 bg-white px-2 py-1"
              >
                {PAGE_SIZES.map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
              <button type="button" className={ICON_BTN} disabled={page <= 1} onClick={() => setPage((p) => p - 1)} aria-label={t("Previous page", "الصفحة السابقة")}>
                {ar ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
              </button>
              <span className="font-semibold text-slate-700">{fmtN(page)} / {fmtN(totalPages)}</span>
              <button type="button" className={ICON_BTN} disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} aria-label={t("Next page", "الصفحة التالية")}>
                {ar ? <ChevronLeft size={14} /> : <ChevronRight size={14} />}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
