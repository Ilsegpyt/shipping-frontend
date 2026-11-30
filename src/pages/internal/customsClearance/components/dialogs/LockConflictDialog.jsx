import { useEffect, useState } from "react";
import { AlertTriangle, Check, Copy, Lock, RefreshCw, ShieldCheck, X } from "lucide-react";
import { useApp } from "../../appContext.js";
import { draftClipboard } from "../../lib/softLock.js";

/**
 * Conflict recovery (FCL pattern). The edits are already backed up as a browser draft;
 * the user can copy them, view the latest server data, or (timeout only) re-acquire the lock and save.
 * type: LOCKED_BY_OTHER | MODIFIED_BY_OTHER | TIMEOUT
 */
export default function LockConflictDialog({ conflict, k, draft, retrying, onDiscard, onRetry, onClose }) {
  const { fmt, lang } = useApp();
  const { t } = fmt;
  const ar = lang === "ar";
  const [copied, setCopied] = useState(false);
  const blocked = conflict.type === "LOCKED_BY_OTHER" || conflict.type === "MODIFIED_BY_OTHER";

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  const reason =
    conflict.type === "LOCKED_BY_OTHER"
      ? t(`${conflict.lockerName || "Another user"} is editing this shipment right now.`, `${conflict.lockerName || "مستخدم آخر"} بيعدّل الشحنة دي دلوقتي.`)
      : conflict.type === "MODIFIED_BY_OTHER"
        ? t("Someone else saved changes to this shipment after you started editing.", "حد تاني حفظ تعديلات على الشحنة دي بعد ما بدأت تعدّل.")
        : conflict.errMsg || t("Your editing session timed out (10 minutes) or the lock could not be renewed.", "انتهت مهلة التعديل (10 دقائق) أو تعذر تجديد القفل.");

  const copy = async () => {
    const { text, html } = draftClipboard(k, draft, fmt);
    try {
      if (window.ClipboardItem && navigator.clipboard?.write)
        await navigator.clipboard.write([
          new window.ClipboardItem({ "text/plain": new Blob([text], { type: "text/plain" }), "text/html": new Blob([html], { type: "text/html" }) }),
        ]);
      else await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      window.prompt(t("Copy your edits:", "انسخ تعديلاتك:"), text);
    }
  };

  return (
    <div className="ccl-tw">
      <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4" role="dialog" aria-modal="true" aria-label={t("Lock conflict", "تعارض في القفل")}>
        <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden" dir={ar ? "rtl" : "ltr"}>
          <div className="px-5 py-4 bg-amber-50 border-b border-amber-200 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-amber-900">
              <AlertTriangle size={20} className="text-amber-600 shrink-0" />
              <h3 className="text-sm font-bold">
                {conflict.type === "MODIFIED_BY_OTHER"
                  ? t("Shipment changed by someone else", "الشحنة اتعدّلت من مستخدم آخر")
                  : t("Lock Conflict or Session Timeout", "تعارض في القفل أو انتهاء المهلة")}
              </h3>
            </div>
            <button type="button" onClick={onClose} className="w-8 h-8 rounded-full text-amber-700 hover:bg-amber-100 flex items-center justify-center cursor-pointer" aria-label={t("Close", "إغلاق")}>
              <X size={16} />
            </button>
          </div>

          <div className="p-5 space-y-3 text-xs text-slate-700">
            <div className="flex items-start gap-2 px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900">
              <ShieldCheck size={16} className="shrink-0 mt-0.5 text-emerald-600" />
              <span>
                <b>{t("Your input is safe:", "بياناتك محفوظة بأمان:")}</b>{" "}
                {conflict.stored
                  ? t("your edits are backed up as a draft in this browser. Use Restore Draft when you edit this shipment again.", "تعديلاتك متخزنة كمسودة في المتصفح ده. استخدم «استرجاع المسودة» لما تعدّل الشحنة تاني.")
                  : t("copy your edits before leaving this screen.", "انسخ تعديلاتك قبل ما تسيب الشاشة.")}
              </span>
            </div>
            <div className="flex items-start gap-2 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200">
              <Lock size={14} className="shrink-0 mt-0.5 text-slate-500" />
              <span>
                <b>{t("Reason:", "سبب التنبيه:")}</b> {reason}
              </span>
            </div>
          </div>

          <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={copy}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer transition ${
                copied ? "bg-emerald-50 text-emerald-700 border-emerald-300" : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
              }`}
              title={t("Copy the edited data as an Excel-ready table (Ctrl+V)", "نسخ كل التعديلات كجدول إكسل جاهز للصق (Ctrl+V)")}
            >
              {copied ? <Check size={13} /> : <Copy size={13} />}
              {copied ? t("Copied", "تم النسخ") : t("Copy as Excel Table", "نسخ كجدول إكسل")}
            </button>
            <button
              type="button"
              onClick={onDiscard}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 text-xs font-semibold cursor-pointer transition"
            >
              <RefreshCw size={13} />
              {blocked ? t("Discard & View Latest", "إلغاء وتحديث لرؤية الجديد") : t("Discard & Refresh", "إلغاء واسترجاع من السيرفر")}
            </button>
            {!blocked && (
              <button
                type="button"
                disabled={retrying}
                onClick={onRetry}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0f4c81] hover:bg-[#0c3c66] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer transition"
              >
                <Lock size={13} className={retrying ? "animate-pulse" : ""} />
                {t("Re-acquire & Save Now", "تجديد القفل وحفظ الآن")}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
