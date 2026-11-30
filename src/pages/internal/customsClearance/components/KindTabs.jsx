import C from "../lib/core.js";
import { useApp } from "../appContext.js";

const ICON = { OceanImport: "↓", Domestic: "⇄", OceanExport: "↑" };

const COUNT_KEY = { OceanImport: "oceanImport", OceanExport: "oceanExport", Domestic: "domestic" };

/**
 * Report tabs. Data Entry: the active tab shows the server's total for the current table.
 * Dashboard: every tab shows its Open + Closed total (from /counts; the loaded dataset as a fallback).
 * Only the reports the user may open are shown (a scoped executive sees a single tab).
 */
export default function KindTabs({ id, scope = "open", dashboard = false }) {
  const { tables, kind, closedKind, switchKind, allowedReportTypes, fmt, counts, dashData, dashLoading } = useApp();
  const current = scope === "closed" ? closedKind : kind;
  const table = tables[scope === "closed" ? "closed" : "open"];
  const dashTotal = (k) => {
    const key = COUNT_KEY[k];
    if (counts?.open && counts?.closed) return (counts.open[key] || 0) + (counts.closed[key] || 0);
    return k === current && !dashLoading ? dashData.length : null;
  };
  return (
    <div className={dashboard ? "dtabs" : "etabs"} id={id}>
      {Object.keys(C.schemas).filter((k) => allowedReportTypes.includes(k)).map((k) => (
        <button key={k} className={(dashboard ? "dtab" : "etab") + (k === current ? " on" : "")} onClick={() => switchKind(k, scope)}>
          <span className="ico">{ICON[k]}</span>
          <span className="lbl">{fmt.name(k)}</span>
          {dashboard
            ? dashTotal(k) != null && <span className="cnt">{fmt.fmtN(dashTotal(k))}</span>
            : k === current && !table.loading && <span className="cnt">{fmt.fmtN(table.totalCount)}</span>}
        </button>
      ))}
    </div>
  );
}
