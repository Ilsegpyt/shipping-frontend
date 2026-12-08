import { useEffect } from "react";
import { useAuth } from "../../../auth/AuthContext";
import { canViewCustomsDashboard, canViewCustomsFinance } from "../../../services/customsClearanceService";
import { AppProvider } from "./AppState.jsx";
import { useApp } from "./appContext.js";
import EntryView from "./components/EntryView.jsx";
import Dashboard from "./components/Dashboard.jsx";
import FinanceView from "./components/FinanceView.jsx";
import SupplementaryView from "./components/SupplementaryView.jsx";
import { ClosedModal, UpdatesModal } from "./components/Archive.jsx";
import { copySelected } from "./components/actions.jsx";
import "./customs-clearance.css";

function Shell() {
  const { user } = useAuth();
  const app = useApp();
  const { lang, theme, setRootEl, view, closedOpen, setClosedOpen, updatesCtx, setUpdatesCtx, dialog, closeDialog, selections, clearSelection, toastState } = app;
  const allowDashboard = canViewCustomsDashboard(user);
  const allowFinance = canViewCustomsFinance(user);

  // Keyboard: Esc closes the top popup (or clears selection); Ctrl/⌘+C copies selected rows.
  useEffect(() => {
    const onKey = (e) => {
      const editing = /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.target.isContentEditable;
      if (e.key === "Escape") {
        if (closedOpen && !dialog && !updatesCtx && selections.closed.size) return clearSelection("closed");
        if (updatesCtx) return setUpdatesCtx(null);
        if (dialog) return closeDialog();
        if (closedOpen) return setClosedOpen(false);
        clearSelection("open");
        clearSelection("closed");
        return;
      }
      if (!editing && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "c") {
        const scope = closedOpen ? "closed" : "open";
        if (selections[scope].size) {
          e.preventDefault();
          copySelected(app, scope);
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });

  // lang / dir / theme live on this root only; the rest of the platform is untouched.
  return (
    <div ref={setRootEl} className="ccl-root" lang={lang} dir={lang === "ar" ? "rtl" : "ltr"} data-theme={theme}>
      <div className="wrap">
        <main>
          {view === "finance" && allowFinance ? (
            <FinanceView />
          ) : app.allowedReportTypes.length === 0 ? (
            // Customs view without any report scope (customsclearance.oceanimport|oceanexport|domestic.view).
            <div role="alert" style={{ padding: "48px 24px", textAlign: "center" }}>
              {lang === "ar"
                ? "ليس لديك صلاحية على أي تقرير تخليص جمركي. تواصل مع مسؤول النظام."
                : "You do not have access to any Customs Clearance report. Please contact your administrator."}
            </div>
          ) : view === "dashboard" && allowDashboard ? (
            <Dashboard />
          ) : view === "supplementary" ? (
            <SupplementaryView />
          ) : (
            <EntryView />
          )}
        </main>
      </div>
      {closedOpen && <ClosedModal />}
      {dialog}
      {updatesCtx && <UpdatesModal />}
      <div className={"toast" + (toastState.on ? " on" : "")} id="toast" role="status" style={{ borderColor: toastState.error ? "var(--bad)" : "var(--line)", whiteSpace: "pre-line" }}>
        {toastState.msg}
      </div>
    </div>
  );
}

export default function CustomsClearance({ defaultView = "entry" }) {
  return (
    <AppProvider initialView={defaultView}>
      <Shell />
    </AppProvider>
  );
}
