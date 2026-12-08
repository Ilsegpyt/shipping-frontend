import { useEffect, useMemo, useRef, useState } from "react";
import Chart from "chart.js/auto";
import C from "../lib/core.js";
import { emptyDashFilter } from "../lib/format.js";
import { dashboardModel, dashboardRows, toggleDashFilter } from "../lib/dashboardModel.js";
import { houseValues } from "../lib/houseRows.js";
import { dashboardPDF, saveBlob } from "../lib/exporters.js";
import { useApp } from "../appContext.js";
import DashboardActionButtons from "../../../../components/common/DashboardActionButtons";
import KindTabs from "./KindTabs.jsx";
import MailDialog from "./dialogs/MailDialog.jsx";

const PALETTE = ["#0b4f7a", "#22b8cf", "#d8a84a", "#0e7c86", "#7a5ea8", "#66788c", "#8ec9a5", "#e7a384", "#5477b4", "#c1a1ca", "#9caaa5"];
const HORIZONTAL_BAR_CHARTS = new Set(["clients", "ports", "currentStage", "lines", "sizes"]);
const shortAxisLabel = (lbl) => {
  const s = String(lbl ?? "");
  return s.length > 28 ? s.slice(0, 27) + "…" : s;
};

function DashFilters() {
  const { fmt, data, kind, dashFilter, setDashFilter, toast } = useApp();
  const { t, label, statusName, clearanceName, certificationName, clientName } = fmt;
  const dates = C.schemas[kind].fields.filter((f) => ["date", "datetime"].includes(f.type));
  const basis = dates.some((f) => f.key === dashFilter.basis) ? dashFilter.basis : dates[0]?.key || "";
  // Options come from the loaded shipments; report-specific fields live in their details object (C.value).
  const vals = (key) => [...new Set(data[kind].map((r) => C.value(r, key)).filter(Boolean))].sort();
  // Clients: one option per client id, shown and sorted by name.
  const clientIds = [...new Set(data[kind].flatMap((r) => houseValues(r, "clientId")).filter(Boolean))].sort((a, b) =>
    String(clientName(a)).localeCompare(String(clientName(b))),
  );

  const change = (key) => (e) => {
    const next = { ...dashFilter, basis, [key]: e.target.value };
    if (next.from && next.to && next.from > next.to) {
      toast(t("End date cannot precede start date.", "تاريخ النهاية مينفعش يسبق البداية."), true);
      return;
    }
    setDashFilter(next);
  };

  const select = (id, values, lab, pretty = (v) => v) => (
    <div className="fld" key={id}>
      <label htmlFor={"df-" + id}>{lab}</label>
      <select id={"df-" + id} value={dashFilter[id]} onChange={change(id)}>
        <option value="">{t("All", "الكل")}</option>
        {values.map((v) => <option key={v} value={v}>{pretty(v)}</option>)}
      </select>
    </div>
  );

  return (
    <div className="rail" id="dashFilters">
      <div className="rrow">
        <div className="fld">
          <label htmlFor="df-basis">{t("Date basis", "أساس التاريخ")}</label>
          <select id="df-basis" value={basis} onChange={change("basis")}>
            {dates.map((f) => <option key={f.key} value={f.key}>{label(f)}</option>)}
          </select>
        </div>
        <div className="fld">
          <label htmlFor="df-from">{t("From", "من")}</label>
          <input id="df-from" type="date" value={dashFilter.from} onChange={change("from")} />
        </div>
        <div className="fld">
          <label htmlFor="df-to">{t("To", "إلى")}</label>
          <input id="df-to" type="date" value={dashFilter.to} onChange={change("to")} />
        </div>
        {select("status", ["Open", "Closed"], t("Status", "حالة الشحنة"), statusName)}
        {select("clientId", clientIds, t("Client", "العميل"), (v) => clientName(v) || v)}
        {kind === "OceanExport" && select("certificationType", vals("certificationType"), t("Certification type", "نوع الشهادة"), certificationName)}
        {kind !== "Domestic" && select("clearanceType", vals("clearanceType"), t("Clearance type", "نوع البيان"), clearanceName)}
        {kind !== "Domestic" && select("port", vals("pod"), "POD")}
        {kind === "OceanImport" && select("shippingLine", vals("shippingLine"), t("Shipping line", "التوكيل الملاحي"))}
        <button className="reset" id="df-reset" onClick={() => setDashFilter(emptyDashFilter())}>{t("Clear filters", "مسح الفلاتر")}</button>
      </div>
    </div>
  );
}

function ChartCard({ spec, onPick }) {
  const { fmt, theme, charts } = useApp();
  const { t, lang } = fmt;
  const canvas = useRef(null);
  let entries = spec.data;
  const aggregated = entries.length > 10 && spec.id !== "months";
  if (aggregated)
    entries = [...entries.slice(0, 10), [t("Other", "أخرى"), entries.slice(10).reduce((s, x) => s + x[1], 0)]];
  const empty = !entries.length || !entries.some((x) => x[1]);
  const horizontal = spec.type === "bar" && HORIZONTAL_BAR_CHARTS.has(spec.id);

  // Cross-filtering (only specs with a `filter`): click an item to toggle its dashFilter, click it again to clear.
  // Not clickable: "Not recorded" buckets (null key) and the aggregated "Other" bar.
  const filter = spec.filter && onPick ? spec.filter : null;
  const canPick = (i) => filter != null && i != null && i >= 0 && !(aggregated && i >= 10) && filter.keys[i] != null && filter.keys[i] !== "";
  // Drawn index of the active item (the "Other" bar when the active item is folded into it); -1 = nothing selected.
  const activeDrawn = !filter || filter.active < 0 ? -1 : aggregated && filter.active >= 10 ? 10 : filter.active;
  const pickRef = useRef(null);
  useEffect(() => {
    pickRef.current = { can: canPick, pick: (i) => canPick(i) && onPick(spec, i) };
  });
  const signature = JSON.stringify([spec.id, spec.type, entries, lang, theme, !!filter, activeDrawn]);

  useEffect(() => {
    if (empty || !canvas.current) return;
    const dark = theme === "dark";
    const tickColor = dark ? "#8fa3b4" : "#66788c";
    const gridColor = dark ? "#243646" : "#edf3f6";
    const valueAxis = { beginAtZero: true, ticks: { precision: 0, color: tickColor }, grid: { color: gridColor } };
    const categoryAxis = {
      ticks: {
        color: tickColor,
        font: { size: horizontal ? 11 : 10 },
        callback(val) {
          return shortAxisLabel(this.getLabelForValue(val));
        },
      },
      grid: { display: false },
    };
    // Item under the pointer: the slice for doughnuts, the whole category band for bars (as in the FTL dashboard).
    const indexAt = (e, ch) => {
      const els =
        spec.type === "doughnut"
          ? ch.getElementsAtEventForMode(e, "nearest", { intersect: true }, true)
          : ch.getElementsAtEventForMode(e, "index", { intersect: false, axis: horizontal ? "y" : "x" }, true);
      return els.length ? els[0].index : null;
    };
    const pointer = (e, on) => {
      if (e.native?.target) e.native.target.style.cursor = on ? "pointer" : "default";
    };
    // Unselected items are dimmed while one is selected, so the user can switch or click again to clear.
    const colors = activeDrawn < 0 ? PALETTE : entries.map((_, i) => PALETTE[i % PALETTE.length] + (i === activeDrawn ? "" : "33"));

    const chart = new Chart(canvas.current, {
      type: spec.type,
      data: {
        labels: entries.map((x) => x[0]),
        datasets: [
          {
            label: t("Count", "العدد"),
            data: entries.map((x) => x[1]),
            backgroundColor: colors,
            borderColor: dark ? "#12202e" : "#fff",
            borderWidth: spec.type === "doughnut" ? 3 : 0,
            borderRadius: spec.type === "bar" ? 5 : 0,
            ...(spec.type === "bar" ? { maxBarThickness: horizontal ? 22 : 40 } : {}),
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        locale: lang === "ar" ? "ar-EG" : "en-US",
        ...(horizontal ? { indexAxis: "y" } : {}),
        ...(filter
          ? {
              onClick: (e, els, ch) => pickRef.current?.pick(indexAt(e, ch)),
              onHover: (e, els, ch) => pointer(e, pickRef.current?.can(indexAt(e, ch))),
            }
          : {}),
        plugins: {
          legend: {
            display: spec.type === "doughnut",
            position: "bottom",
            labels: { color: dark ? "#e6eef4" : "#66788c", font: { family: "Segoe UI", size: 11 } },
            ...(filter
              ? {
                  onClick: (e, item) => pickRef.current?.pick(item.index),
                  onHover: (e, item) => pointer(e, pickRef.current?.can(item.index)),
                  onLeave: (e) => pointer(e, false),
                }
              : {}),
          },
          tooltip: { rtl: lang === "ar" },
        },
        ...(spec.type !== "doughnut"
          ? { scales: horizontal ? { x: valueAxis, y: categoryAxis } : { x: categoryAxis, y: valueAxis } }
          : { cutout: "64%" }),
      },
    });
    const registry = charts.current; // the same Map for the life of the page (used by the PDF export)
    registry.set(spec.id, chart);
    return () => {
      chart.destroy();
      if (registry.get(spec.id) === chart) registry.delete(spec.id);
    };
    // signature captures every input that changes the drawing
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, empty]);

  return (
    <div className={"card s" + spec.span}>
      <h3>{spec.title}</h3>
      <div className="sub">{spec.sub}</div>
      <div className="ch" id={"wrap-" + spec.id}>
        {empty ? (
          <div className="chart-empty">{t("No recorded data in the current filters.", "لا توجد بيانات مسجلة ضمن الفلاتر الحالية.")}</div>
        ) : (
          <canvas ref={canvas} id={"chart-" + spec.id} aria-label={spec.title} role="img" />
        )}
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { fmt, lang, setLang, data, kind, dashFilter, setDashFilter, dashSnapshot: dashSnapshotRef, dashLoading, dashError, dashLoadedAt, refreshDash, charts, openDialog, toast } = useApp();
  const [savingPdf, setSavingPdf] = useState(false);
  const exportReady = !dashLoading && !dashError;

  // PDF of what is on screen: the snapshot (KPIs, insights, filters) plus the drawn Chart.js charts.
  const savePdf = async () => {
    const snap = dashSnapshotRef.current;
    if (!snap || savingPdf) return;
    setSavingPdf(true);
    try {
      const withCharts = { ...snap, charts: snap.chartList.map((c) => ({ title: c.title, chart: charts.current.get(c.id) })).filter((c) => c.chart) };
      saveBlob(await dashboardPDF(withCharts, fmt), "ILS_Customs_Dashboard.pdf");
    } catch (e) {
      toast(e?.message || t("Could not create the PDF.", "تعذر إنشاء ملف PDF."), true);
    } finally {
      setSavingPdf(false);
    }
  };
  const emailDashboard = () => {
    if (!dashSnapshotRef.current) return;
    openDialog(<MailDialog scope="dashboard" />);
  };
  const { t, name, label, fmtN, statusName, clearanceName, certificationName, clientName } = fmt;
  const rows = useMemo(() => dashboardRows(data[kind], dashFilter), [data, kind, dashFilter]);
  const { metrics, specs, insights } = useMemo(
    () => dashboardModel(kind, rows, fmt, { allRows: data[kind], filter: dashFilter }),
    [kind, rows, fmt, data, dashFilter],
  );
  // Chart click -> the same dashFilter the rail edits, so DashFilters / Clear filters stay in sync.
  const pickChartItem = (spec, index) => {
    const next = toggleDashFilter(kind, dashFilter, spec, index);
    if (next) setDashFilter(next);
  };

  const dates = C.schemas[kind].fields.filter((f) => ["date", "datetime"].includes(f.type));
  const basis = dates.find((f) => f.key === dashFilter.basis) || dates[0];
  const meta =
    name(kind) + " · " + fmtN(rows.length) + " " + t("shipments", "شحنة") + " · " +
    t("All cards and charts use these filters.", "كل المؤشرات والرسوم تستخدم نفس الفلاتر.") +
    (dashFilter.from || dashFilter.to ? " · " + label(basis) + " " + (dashFilter.from || "…") + " — " + (dashFilter.to || "…") : "");

  const filterNames = { from: t("From", "من"), to: t("To", "إلى"), clientId: t("Client", "العميل"), status: t("Status", "الحالة"), clearanceType: t("Clearance type", "نوع البيان"), certificationType: t("Certification type", "نوع الشهادة"), port: "POD", shippingLine: t("Shipping line", "التوكيل الملاحي") };
  const active = Object.entries(dashFilter)
    .filter(([k, v]) => v && k !== "basis")
    .map(([k, v]) => filterNames[k] + ": " + (k === "status" ? statusName(v) : k === "clearanceType" ? clearanceName(v) : k === "certificationType" ? certificationName(v) : k === "clientId" ? clientName(v) || v : v))
    .join(" · ");
  const kpiValue = (v) => (v === "—" ? "—" : fmtN(v));

  // Snapshot for the PDF / email exporters (they run outside this component), stored after each render.
  const snapshot = {
    title: name(kind),
    meta,
    active,
    kpis: metrics.map((m) => ({ label: m.label, value: kpiValue(m.value) })),
    insights,
    chartList: specs.map((s) => ({ id: s.id, title: s.title })),
  };
  useEffect(() => {
    dashSnapshotRef.current = snapshot;
  });

  return (
    <section id="dash">
      <div className="ccl-tw flex flex-wrap items-center justify-end gap-2 mb-3">
        <DashboardActionButtons
          lang={lang}
          disabled={!exportReady}
          savingPdf={savingPdf}
          onSavePdf={savePdf}
          onEmail={emailDashboard}
          onToggleLang={() => setLang(lang === "en" ? "ar" : "en")}
        />
      </div>
      <KindTabs id="dashTabs" scope="open" dashboard />
      <div className="sysbar" id="dashStatus">
        <span className="chipst" role={dashError ? "alert" : "status"} style={dashError ? { color: "var(--bad)" } : undefined}>
          {dashError
            ? dashError
            : dashLoading
              ? t("Loading all Open and Closed shipments…", "جاري تحميل كل الشحنات المفتوحة والمغلقة…")
              : t("Open + Closed shipments", "الشحنات المفتوحة والمغلقة") +
                (dashLoadedAt ? " · " + t("updated ", "آخر تحديث ") + dashLoadedAt.toLocaleTimeString(fmt.lang === "ar" ? "ar-EG" : "en-US", { hour: "2-digit", minute: "2-digit" }) : "")}
        </span>
        {dashError && (
          <button className="ebtn" id="dashRefresh" onClick={refreshDash} disabled={dashLoading}>
            {t("Retry", "إعادة المحاولة")}
          </button>
        )}
      </div>
      <DashFilters />
      <div className="active-note" id="dashMeta">{meta}</div>
      <div className="active-note" id="dashHint">
        {active
          ? t("Filtered by ", "مفلترة حسب ") + active + t(" — click the selected bar or slice again to clear it.", " — اضغط على العمود أو الجزء المحدد مرة أخرى لإلغائه.")
          : t("Tip: click a bar or slice (status, client, type, POD, shipping line, month) to filter the whole dashboard; click it again to clear.",
              "تلميح: اضغط على عمود أو جزء (الحالة، العميل، النوع، POD، التوكيل، الشهر) لفلترة اللوحة كلها؛ واضغط مرة أخرى للإلغاء.")}
      </div>
      <div className="kpis" id="kpis">
        {metrics.map((m) => (
          <div className={"kpi " + m.color} key={m.label}>
            <div className="k-top">
              <span className="k-ico">{m.ico}</span>
              <span className="k-label">{m.label}</span>
            </div>
            <div className="k-val">{kpiValue(m.value)}</div>
            <div className="k-sub">{m.sub}</div>
          </div>
        ))}
      </div>
      <div className="card insights">
        <h3>{t("Clearance insights", "قراءات التخليص")}</h3>
        <div className="sub">{t("Based on recorded values in the current filters", "حسب القيم المسجلة ضمن الفلاتر الحالية")}</div>
        <ul id="insightList">
          {insights.map((x) => <li key={x}>{x}</li>)}
        </ul>
      </div>
      <div className="grid" id="chartGrid">
        {specs.map((spec) => <ChartCard key={kind + spec.id} spec={spec} onPick={pickChartItem} />)}
      </div>
    </section>
  );
}
