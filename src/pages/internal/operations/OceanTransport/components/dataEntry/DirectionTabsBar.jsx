import { FileSpreadsheet, CheckCircle2, Mail, RefreshCw, Trash2, LayoutDashboard, Globe, ArrowRightLeft, ClipboardCheck } from 'lucide-react';

export default function DirectionTabsBar({
  activeExportCount,
  activeImportCount,
  canExportExcel,
  canViewCustomsSuggestions,
  canViewDashboard,
  counts,
  currentDir,
  customsSuggestionsCount,
  deletedOperations,
  deliveredOperations,
  fclRecommendedCount,
  handleEmailItClick,
  handleExportExcelClick,
  handleTabClick,
  isDeliveredTab,
  isEmailLoading,
  isExportExcelLoading,
  isFclSideTab,
  lang,
  onSwitchToDashboard,
  onToggleLang,
  serverTotalCount,
}) {
  return (
    <div className="ebar flex flex-wrap items-center justify-between gap-3">
      {/* Left Side: Direction Tabs + Deleted */}
      <div className="etabs flex items-center gap-1.5 flex-wrap">
        <button
          type="button"
          onClick={() => handleTabClick('Import')}
          className={`etab ${currentDir === 'Import' ? 'on' : ''}`}
        >
          <span className="ico">↓</span>
          <span>{lang === 'ar' ? 'وارد' : 'Import'}</span>
          <span className="cnt">{counts?.activeImportCount ?? activeImportCount}</span>
        </button>

        <button
          type="button"
          onClick={() => handleTabClick('Export')}
          className={`etab ${currentDir === 'Export' ? 'on' : ''}`}
        >
          <span className="ico">↑</span>
          <span>{lang === 'ar' ? 'صادر' : 'Export'}</span>
          <span className="cnt">{counts?.activeExportCount ?? activeExportCount}</span>
        </button>

        <button
          type="button"
          onClick={() => handleTabClick('Delivered')}
          className={`etab ${isDeliveredTab ? 'on' : ''} border-emerald-200 hover:border-emerald-300 text-emerald-800 bg-emerald-50/70`}
          title={lang === 'ar' ? 'سجل العمليات والشحنات المسلّمة' : 'Delivered Shipments Archive'}
        >
          <CheckCircle2 size={13} className="text-emerald-600" />
          <span>{lang === 'ar' ? 'الشحنات المسلّمة' : 'Delivered shipments'}</span>
          <span className="cnt bg-emerald-100 text-emerald-800 border-emerald-200">{counts?.deliveredCount ?? (currentDir === 'Delivered' ? serverTotalCount : deliveredOperations.length)}</span>
        </button>

        {/* Deleted Button (View soft-deleted shipments) */}
        <button
          type="button"
          onClick={() => handleTabClick('Deleted')}
          className={`etab ${currentDir === 'Deleted' ? 'on' : ''} border-rose-200 hover:border-rose-300 text-rose-700 bg-rose-50/70`}
          title={lang === 'ar' ? 'عرض العمليات غير النشطة' : 'View Inactive Shipments'}
        >
          <Trash2 size={13} className="text-rose-600" />
          <span>{lang === 'ar' ? 'غير النشطة' : 'Inactive'}</span>
          <span className="cnt bg-rose-100 text-rose-700 border-rose-200">{counts?.inactiveCount ?? (currentDir === 'Deleted' ? serverTotalCount : deletedOperations.length)}</span>
        </button>

        {/* FCL Recommendations Button */}
        <button
          type="button"
          onClick={() => handleTabClick('FCL')}
          className={`etab ${currentDir === 'FCL' ? 'on bg-blue-600 text-white border-blue-600 shadow-sm' : 'border-blue-200 hover:border-blue-300 text-blue-700 bg-blue-50/70'}`}
          title={lang === 'ar' ? 'ترشيحات FCL' : 'FCL Recommendations'}
        >
          <ArrowRightLeft size={13} className={currentDir === 'FCL' ? 'text-white' : 'text-blue-600'} />
          <span>{lang === 'ar' ? 'ترشيحات FCL' : 'FCL Recommendations'}</span>
          <span className={`cnt ${currentDir === 'FCL' ? 'bg-blue-700 text-white border-blue-700' : 'bg-blue-100 text-blue-700 border-blue-200'}`}>
            {fclRecommendedCount}
          </span>
        </button>

        {/* Customs Suggestions Button (Ocean Import shipments suggested by Customs Clearance) */}
        {canViewCustomsSuggestions && (
          <button
            type="button"
            onClick={() => handleTabClick('CustomsSuggestions')}
            className={`etab ${currentDir === 'CustomsSuggestions' ? 'on bg-teal-600 text-white border-teal-600 shadow-sm' : 'border-teal-200 hover:border-teal-300 text-teal-700 bg-teal-50/70'}`}
            title={lang === 'ar' ? 'اقتراحات التخليص' : 'Customs Suggestions'}
          >
            <ClipboardCheck size={13} className={currentDir === 'CustomsSuggestions' ? 'text-white' : 'text-teal-600'} />
            <span>{lang === 'ar' ? 'اقتراحات التخليص' : 'Customs Suggestions'}</span>
            <span className={`cnt ${currentDir === 'CustomsSuggestions' ? 'bg-teal-700 text-white border-teal-700' : 'bg-teal-100 text-teal-700 border-teal-200'}`}>
              {customsSuggestionsCount}
            </span>
          </button>
        )}
      </div>

      <div className="espacer" />

      {/* Right Side: Section 2 Relocated Actions */}
      <div className="estatus flex items-center gap-2 flex-wrap">
        {canViewDashboard && (
          <button
            type="button"
            onClick={onSwitchToDashboard}
            className="ebtn text-xs font-semibold flex items-center gap-1.5 text-blue-700 bg-blue-50/80 border border-blue-200 hover:bg-blue-100 shadow-2xs"
          >
            <LayoutDashboard size={13} />
            <span>{lang === 'ar' ? 'الداشبورد' : 'View Dashboard'}</span>
          </button>
        )}

        {currentDir !== 'Deleted' && !isFclSideTab && (
          <button
            type="button"
            onClick={handleEmailItClick}
            disabled={isEmailLoading}
            className={`ebtn text-xs font-semibold flex items-center gap-1.5 text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 shadow-2xs ${isEmailLoading ? 'opacity-60 cursor-wait' : ''}`}
          >
            {isEmailLoading ? (
              <RefreshCw size={13} className="text-slate-500 animate-spin" />
            ) : (
              <Mail size={13} className="text-slate-500" />
            )}
            <span>{isEmailLoading ? (lang === 'ar' ? 'جاري التحميل...' : 'Loading...') : 'Email it'}</span>
          </button>
        )}

        {canExportExcel && currentDir !== 'Deleted' && !isFclSideTab && (
          <button
            type="button"
            onClick={handleExportExcelClick}
            disabled={isExportExcelLoading}
            className={`ebtn text-xs font-semibold flex items-center gap-1.5 text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 shadow-2xs ${isExportExcelLoading ? 'opacity-60 cursor-wait' : 'cursor-pointer'}`}
          >
            {isExportExcelLoading ? (
              <RefreshCw size={13} className="text-slate-500 animate-spin" />
            ) : (
              <FileSpreadsheet size={13} className="text-emerald-600" />
            )}
            <span>{isExportExcelLoading ? (lang === 'ar' ? 'جاري التحميل...' : 'Loading...') : (lang === 'ar' ? 'حفظ كاكسيل' : 'Save as Excel')}</span>
          </button>
        )}

        {onToggleLang && (
          <button
            type="button"
            onClick={onToggleLang}
            className="ebtn text-xs font-medium flex items-center gap-1 text-slate-600 bg-white border border-slate-200 hover:bg-slate-50"
            title="Change Language"
          >
            <Globe size={13} />
            <span>{lang === 'ar' ? 'EN' : 'عربي'}</span>
          </button>
        )}
      </div>
    </div>
  );
}
