import { RefreshCw } from 'lucide-react';
import { fmtUpdateDateTime } from './dateTimeUtils';

export default function UpdatesModal({
  activeUpdateRow,
  currentUserName,
  handleAddUpdate,
  isSubmittingUpdate,
  lang,
  newUpdateText,
  setNewUpdateText,
  setUpdatesModalOpen,
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4 animate-in fade-in duration-150">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg border border-slate-100 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 pt-6 pb-4">
          <h3 className="text-xl font-bold text-slate-800 tracking-tight">
            Updates — {activeUpdateRow.shipRef || activeUpdateRow.row?._ref || 'OPS'}
          </h3>
          <button
            type="button"
            onClick={() => setUpdatesModalOpen(false)}
            className="w-8 h-8 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center transition cursor-pointer text-lg"
            title="Close"
          >
            ✕
          </button>
        </div>

        {/* Input Form */}
        <div className="px-6 pb-3">
          <div className="flex items-center gap-2">
            <input
              type="text"
              placeholder="Type the update and press Enter..."
              value={newUpdateText}
              onChange={(e) => setNewUpdateText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddUpdate();
                }
              }}
              className="flex-1 rounded-xl border border-slate-300 px-4 py-2.5 text-sm text-slate-800 outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-100 placeholder:text-slate-400"
            />
            <button
              type="button"
              disabled={isSubmittingUpdate || !newUpdateText.trim()}
              onClick={handleAddUpdate}
              className="px-5 py-2.5 rounded-xl bg-[#0f4c81] hover:bg-[#0c3c66] text-white text-sm font-semibold transition disabled:opacity-40 disabled:cursor-not-allowed shrink-0 flex items-center gap-1 shadow-sm cursor-pointer"
            >
              {isSubmittingUpdate ? (
                <RefreshCw size={14} className="animate-spin" />
              ) : (
                '+ Add update'
              )}
            </button>
          </div>
          <p className="text-xs text-slate-400 mt-2 font-medium">
            Will be recorded as <span className="font-semibold text-slate-600">{currentUserName}</span>
          </p>
        </div>

        {/* Updates List (Showing only manual user-created updates) */}
        <div className="px-6 pb-6 pt-2 overflow-y-auto flex-1 space-y-2.5">
          {(() => {
            const manualUpdates = (activeUpdateRow.row.updates || []).filter(
              (up) =>
                !up.details ||
                (!up.details.startsWith('Export container updated') &&
                  !up.details.startsWith('Import container updated'))
            );

            if (manualUpdates.length === 0) {
              return (
                <div className="py-8 text-center text-sm text-slate-400 italic font-medium">
                  {lang === 'ar' ? 'لا توجد تحديثات يدوية حتى الآن' : 'No manual updates yet'}
                </div>
              );
            }

            return manualUpdates.map((up, idx) => {
              const totalCount = manualUpdates.length;
              const itemNumber = totalCount - idx;
              const isLatest = idx === 0;

              return (
                <div
                  key={up.id || idx}
                  className="flex items-center justify-between p-3.5 rounded-2xl border border-slate-200/90 bg-white hover:border-slate-300 transition shadow-xs"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {/* Numbered badge */}
                    <div className="w-7 h-7 rounded-full bg-[#0f4c81] text-white font-bold text-xs flex items-center justify-center shrink-0">
                      {itemNumber}
                    </div>
                    <div className="flex flex-col min-w-0">
                      <span className="text-sm font-bold text-slate-900 leading-tight break-words">
                        {up.details}
                      </span>
                      <span className="text-[11px] text-slate-500 font-medium mt-1 leading-tight">
                        {fmtUpdateDateTime(up.createdAtUtc)} · <span className="text-slate-700 font-semibold">{up.createdByName || currentUserName}</span>
                      </span>
                    </div>
                  </div>

                  {/* Latest badge on the first item */}
                  {isLatest && (
                    <span className="ml-3 px-2.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700 text-[11px] font-semibold border border-emerald-200/70 shrink-0">
                      latest
                    </span>
                  )}
                </div>
              );
            });
          })()}
        </div>
      </div>
    </div>
  );
}
