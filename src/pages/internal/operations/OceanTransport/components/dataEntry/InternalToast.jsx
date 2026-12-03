import { CheckCircle, X, AlertTriangle, AlertCircle, Info } from 'lucide-react';

export default function InternalToast({
  internalToast,
  internalToastTimeoutRef,
  lang,
  setInternalToast,
}) {
  return (
        <div
          onMouseEnter={() => {
            if (internalToastTimeoutRef.current) clearTimeout(internalToastTimeoutRef.current);
          }}
          onMouseLeave={() => {
            if (internalToastTimeoutRef.current) clearTimeout(internalToastTimeoutRef.current);
            internalToastTimeoutRef.current = setTimeout(() => setInternalToast(null), 4000);
          }}
          className={`fixed bottom-6 right-6 z-50 flex items-start gap-3.5 p-4 rounded-2xl shadow-2xl border backdrop-blur-xl transition-all animate-in fade-in slide-in-from-bottom-5 duration-300 max-w-lg ${internalToast.type === 'error'
            ? 'bg-rose-950/95 text-rose-100 border-rose-600/70 shadow-rose-950/50 ring-1 ring-rose-500/30'
            : internalToast.type === 'warning'
              ? 'bg-amber-950/95 text-amber-100 border-amber-500/70 shadow-amber-950/50 ring-1 ring-amber-500/30'
              : internalToast.type === 'success'
                ? 'bg-emerald-950/95 text-emerald-100 border-emerald-500/70 shadow-emerald-950/50 ring-1 ring-emerald-500/30'
                : 'bg-slate-900/95 text-slate-100 border-slate-700/80 shadow-slate-950/50 ring-1 ring-slate-600/30'
            }`}
          dir={lang === 'ar' ? 'rtl' : 'ltr'}
        >
          {/* Status Icon */}
          <div className="shrink-0 mt-0.5">
            {internalToast.type === 'error' && (
              <div className="p-2 rounded-xl bg-rose-500/20 text-rose-300">
                <AlertCircle size={20} />
              </div>
            )}
            {internalToast.type === 'warning' && (
              <div className="p-2 rounded-xl bg-amber-500/20 text-amber-300">
                <AlertTriangle size={20} />
              </div>
            )}
            {internalToast.type === 'success' && (
              <div className="p-2 rounded-xl bg-emerald-500/20 text-emerald-300">
                <CheckCircle size={20} />
              </div>
            )}
            {internalToast.type === 'info' && (
              <div className="p-2 rounded-xl bg-sky-500/20 text-sky-300">
                <Info size={20} />
              </div>
            )}
          </div>

          {/* Content Body */}
          <div className="flex-1 min-w-0 pr-1">
            {internalToast.title && (
              <div className="text-xs font-bold uppercase tracking-wider mb-1 opacity-90 flex items-center gap-1.5">
                <span>{internalToast.title}</span>
              </div>
            )}
            <div className="text-xs sm:text-sm font-medium leading-relaxed select-text">
              {internalToast.message}
            </div>
          </div>

          {/* Dismiss Button */}
          <button
            type="button"
            onClick={() => setInternalToast(null)}
            className="shrink-0 text-slate-400 hover:text-white p-1 rounded-lg hover:bg-white/10 transition cursor-pointer"
            title={lang === 'ar' ? 'إغلاق' : 'Close'}
          >
            <X size={16} />
          </button>
        </div>
  );
}
