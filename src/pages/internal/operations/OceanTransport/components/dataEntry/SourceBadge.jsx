const SOURCE_BADGES = {
  form: { en: 'Manual', ar: 'إدخال يدوي', cls: 'bg-slate-50 text-slate-700 border-slate-200' },
  import: { en: 'Excel Import', ar: 'استيراد إكسل', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  fcl: { en: 'FCL', ar: 'FCL', cls: 'bg-blue-50 text-blue-700 border-blue-200' },
  customsclearance: { en: 'Customs Clearance', ar: 'التخليص الجمركي', cls: 'bg-teal-50 text-teal-700 border-teal-200' },
};

const SourceBadge = ({ source, lang }) => {
  const badge = SOURCE_BADGES[String(source || 'Form').toLowerCase()] || SOURCE_BADGES.form;
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold whitespace-nowrap ${badge.cls}`}>
      {lang === 'ar' ? badge.ar : badge.en}
    </span>
  );
};

export default SourceBadge;
