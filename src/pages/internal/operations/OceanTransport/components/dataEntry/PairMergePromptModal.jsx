export default function PairMergePromptModal({
  handleMergePair,
  lang,
  pairPromptModal,
  setPairPromptModal,
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4 animate-in fade-in duration-150">
      <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full border border-slate-100 p-6 text-slate-800">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-2xl bg-sky-100 text-sky-600 flex items-center justify-center text-xl shrink-0 shadow-xs">
            🔗
          </div>
          <div>
            <h3 className="font-bold text-base text-slate-900">
              {lang === 'ar' ? 'دمج حاويتين 20\' على نفس الشاحنة' : 'Merge 2x20\' Containers'}
            </h3>
            <p className="text-xs text-slate-500 font-medium">
              {lang === 'ar' ? 'اكتشاف ذكي لنفس رقم العربية' : 'Smart Truck Detection'}
            </p>
          </div>
        </div>

        <p className="text-sm text-slate-600 leading-relaxed mb-5">
          {lang === 'ar'
            ? `رقم السيارة (${pairPromptModal.carNo}) مسجل لحاوية أخرى مقاس 20' في نفس العملية (${pairPromptModal.row1.cntr || 'بدون رقم'}). هل تريد دمجهما معاً على نفس الشاحنة (تريلا واحدة)؟`
            : `Car No. (${pairPromptModal.carNo}) is already entered for another 20' container in this operation (${pairPromptModal.row1.cntr || 'no #'}) on this truck. Would you like to merge them?`}
        </p>

        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={() => setPairPromptModal(null)}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            {lang === 'ar' ? 'إلغاء' : 'Cancel'}
          </button>
          <button
            type="button"
            onClick={() => {
              handleMergePair(pairPromptModal.shipRef, pairPromptModal.row1._rowId, pairPromptModal.row2._rowId);
              setPairPromptModal(null);
            }}
            className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-sky-600 hover:bg-sky-700 shadow-md transition-all cursor-pointer flex items-center gap-1.5"
          >
            <span>🔗</span>
            <span>{lang === 'ar' ? 'نعم، ادمجهما معاً' : 'Yes, Merge Together'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
