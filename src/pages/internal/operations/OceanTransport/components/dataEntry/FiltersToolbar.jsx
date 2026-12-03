import { Search, X, RotateCcw } from 'lucide-react';
import SearchableSelect from '../../../../../../components/common/SearchableSelect';
import { CONTAINER_TYPES } from '../../constants';
import FclRulesToolbar from '../FclRulesToolbar';

export default function FiltersToolbar({
  activeFiltersCount,
  baseCols,
  clearTabPagesCache,
  currentDir,
  fclOptions,
  filters,
  handleClearRules,
  handleResetFilters,
  handleSortChange,
  isActiveDataEntry,
  lang,
  lookups,
  page,
  pageSize,
  portOptions,
  ruleRows,
  searchInputRef,
  searchTerm,
  setFilters,
  setPage,
  setRuleRows,
  setSearchTerm,
  shippingLineFilterOptions,
  totalPages,
  totalShipments,
  totalTrips,
  uniqueCreators,
  uniqueInactiveAuthors,
}) {
  return (
        <>
          <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs space-y-3">
            {/* Row 1: Spacious Search Bar with Full Readable Placeholder */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className={isActiveDataEntry ? 'relative w-[300px] shrink-0' : 'relative flex-1 max-w-2xl'}>
                <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <Search size={16} />
                </span>
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchTerm}
                  onChange={(e) => { setSearchTerm(e.target.value); setPage(1); }}
                  placeholder={
                    lang === 'ar'
                      ? 'بحث شامل بالشحنة، الحاوية، البوليصة، البوكينج، العميل، الخط، السائق... (Ctrl + K)'
                      : 'Search by Shipment #, Container #, BL, Booking, Client, Line, Driver... (Ctrl + K)'
                  }
                  className="w-full pl-9 pr-20 py-2 rounded-xl border border-slate-300 bg-slate-50/70 text-xs font-medium text-slate-800 outline-none focus:bg-white focus:border-sky-500 focus:ring-2 focus:ring-sky-100 transition shadow-2xs"
                />
                <div className="absolute inset-y-0 right-0 pr-2.5 flex items-center gap-1.5">
                  {searchTerm && (
                    <button
                      type="button"
                      onClick={() => { setSearchTerm(''); setPage(1); }}
                      className="p-1 text-slate-400 hover:text-slate-600 rounded-md hover:bg-slate-100 cursor-pointer"
                      title="مسح البحث"
                    >
                      <X size={13} />
                    </button>
                  )}
                  <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 text-[10px] font-semibold text-slate-400 bg-slate-100 border border-slate-200 rounded">
                    Ctrl K
                  </kbd>
                </div>
              </div>

              {/* Active tabs: rules, + Rule / Clear and Sort by share this row with the quick search (wrapping) */}
              {isActiveDataEntry && (
                <FclRulesToolbar
                  inline
                  lang={lang}
                  cols={baseCols}
                  rules={ruleRows}
                  onRulesChange={setRuleRows}
                  options={fclOptions}
                  sortBy={filters.sortBy}
                  sortDirection={filters.sortDirection}
                  onSortChange={handleSortChange}
                  onClear={handleClearRules}
                />
              )}

              {/* Quick Direction Toggle (All / Import / Export) for Delivered and Inactive tabs */}
              {(currentDir === 'Delivered' || currentDir === 'Deleted') && (
                <div
                  className="inline-flex items-center p-1 bg-slate-100 rounded-xl border border-slate-200/80 shadow-2xs shrink-0"
                  role="group"
                  aria-label={lang === 'ar' ? 'تصفية حسب نوع الشحنة' : 'Filter by direction'}
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (filters.direction !== '') {
                        clearTabPagesCache();
                        setFilters((prev) => ({ ...prev, direction: '' }));
                        setPage(1);
                      }
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                      !filters.direction
                        ? 'bg-slate-900 text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                    }`}
                  >
                    <span>{lang === 'ar' ? 'الكل' : 'All'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (filters.direction !== 'Import') {
                        clearTabPagesCache();
                        setFilters((prev) => ({ ...prev, direction: 'Import' }));
                        setPage(1);
                      }
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                      filters.direction === 'Import'
                        ? 'bg-sky-600 text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                    }`}
                  >
                    <span className="text-[12px] font-bold">↓</span>
                    <span>{lang === 'ar' ? 'وارد' : 'Import'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (filters.direction !== 'Export') {
                        clearTabPagesCache();
                        setFilters((prev) => ({ ...prev, direction: 'Export' }));
                        setPage(1);
                      }
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                      filters.direction === 'Export'
                        ? 'bg-purple-600 text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                    }`}
                  >
                    <span className="text-[12px] font-bold">↑</span>
                    <span>{lang === 'ar' ? 'صادر' : 'Export'}</span>
                  </button>
                </div>
              )}

              <div className="flex items-center gap-2">
                {activeFiltersCount > 0 && (
                  <span className="px-2.5 py-1 bg-sky-50 text-sky-700 border border-sky-200 rounded-lg text-xs font-semibold">
                    {activeFiltersCount} {lang === 'ar' ? 'فلاتر مطبقة' : 'active filters'}
                  </span>
                )}
                {(activeFiltersCount > 0 || searchTerm) && (
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="inline-flex items-center gap-1 text-xs text-rose-600 hover:text-rose-700 font-semibold px-2.5 py-1.5 rounded-xl hover:bg-rose-50 border border-transparent hover:border-rose-200 cursor-pointer transition shadow-2xs"
                  >
                    <RotateCcw size={13} />
                    <span>{lang === 'ar' ? 'إعادة ضبط الفلاتر' : 'Reset Filters'}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Row 2: Delivered / Inactive archive filters (active tabs keep everything on the row above) */}
            {!isActiveDataEntry && (
            <div className="flex items-center gap-2 pt-2 border-t border-slate-100 overflow-x-auto no-scrollbar pb-1">
              {/* Client Filter */}
              <select
                value={filters.client}
                onChange={(e) => { setFilters({ ...filters, client: e.target.value }); setPage(1); }}
                className="text-xs rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-slate-700 outline-none focus:border-sky-500 cursor-pointer shrink-0 min-w-[145px] max-w-[170px]"
              >
                <option value="">{lang === 'ar' ? 'العميل: الكل' : 'Client: All'}</option>
                {fclOptions
                  ? fclOptions.clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))
                  : (lookups.customers || []).map((c) => (
                      <option key={c.customerId || c.id} value={c.companyName || c.name}>
                        {c.companyName || c.name}
                      </option>
                    ))}
              </select>

              {/* Shipping Line Filter (SearchableSelect) */}
              <div className="shrink-0 min-w-[145px] max-w-[170px] w-[155px]">
                <SearchableSelect
                  variant="filter"
                  value={filters.line}
                  placeholder={lang === 'ar' ? 'الخط: الكل' : 'Line: All'}
                  options={fclOptions ? fclOptions.lines.map((l) => ({ value: l.id, label: l.name, searchStr: l.name })) : shippingLineFilterOptions}
                  onChange={(val, opt) => {
                    const name = fclOptions ? (val || '') : (opt?.item?.name || opt?.raw?.name || val || '');
                    setFilters({ ...filters, line: name });
                    setPage(1);
                  }}
                />
              </div>

              {/* Port Filter (High-speed searchable) */}
              <div className="shrink-0 min-w-[145px] max-w-[170px] w-[155px]">
                <SearchableSelect
                  variant="filter"
                  value={filters.port}
                  placeholder={lang === 'ar' ? 'الميناء: الكل' : 'Port: All'}
                  options={fclOptions ? fclOptions.ports.map((x) => ({ value: x.id, label: x.name, searchStr: x.name })) : portOptions}
                  onChange={(val, opt) => {
                    const name = fclOptions ? (val || '') : (opt?.raw?.name || opt?.label?.replace(/\s*\(.*\)$/, '') || val);
                    setFilters({ ...filters, port: name });
                    setPage(1);
                  }}
                />
              </div>

              {/* Transporter Filter */}
              <select
                value={filters.transporter}
                onChange={(e) => { setFilters({ ...filters, transporter: e.target.value }); setPage(1); }}
                className="text-xs rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-slate-700 outline-none focus:border-sky-500 cursor-pointer shrink-0 min-w-[145px] max-w-[170px]"
              >
                <option value="">{lang === 'ar' ? 'المقاول: الكل' : 'Transporter: All'}</option>
                {(fclOptions ? fclOptions.transporters : lookups.transporters || []).map((t) => (
                  <option key={t.id} value={fclOptions ? t.id : t.name}>
                    {t.name}
                  </option>
                ))}
              </select>

              {/* Container Type Filter */}
              <select
                value={filters.containerType}
                onChange={(e) => { setFilters({ ...filters, containerType: e.target.value }); setPage(1); }}
                className="text-xs rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-slate-700 outline-none focus:border-sky-500 cursor-pointer shrink-0 min-w-[135px] max-w-[160px]"
              >
                <option value="">{lang === 'ar' ? 'نوع الحاوية: الكل' : 'CNTR Type: All'}</option>
                {(fclOptions ? CONTAINER_TYPES.filter((t) => fclOptions.containerTypes.includes(t.value)) : CONTAINER_TYPES).map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>

              {/* Destination Filter */}
              <select
                value={filters.destination}
                onChange={(e) => { setFilters({ ...filters, destination: e.target.value }); setPage(1); }}
                className="text-xs rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-slate-700 outline-none focus:border-sky-500 cursor-pointer shrink-0 min-w-[135px] max-w-[160px]"
              >
                <option value="">{lang === 'ar' ? 'الوجهة: الكل' : 'Destination: All'}</option>
                {(fclOptions ? fclOptions.destinations : (lookups.destinations || []).map((d) => (typeof d === 'string' ? d : d.name || d.label || d.value))).map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>

              {/* Export-Only Filters: Clearance Type & Customs */}
              {currentDir === 'Export' && (
                <>
                  {/* Clearance Type (CERT / BOSLA) */}
                  <select
                    value={filters.clearanceType}
                    onChange={(e) => { setFilters({ ...filters, clearanceType: e.target.value }); setPage(1); }}
                    className="text-xs rounded-xl border border-sky-300 bg-sky-50/50 px-2.5 py-1.5 text-slate-700 outline-none focus:border-sky-500 cursor-pointer shrink-0 max-w-[125px] font-medium"
                    title={lang === 'ar' ? 'نوع الإفراج (صادر فقط)' : 'Clearance Type (Export only)'}
                  >
                    <option value="">{lang === 'ar' ? 'الإفراج: الكل' : 'Clearance: All'}</option>
                    <option value="CERT">CERT</option>
                    <option value="BOSLA">BOSLA</option>
                  </select>

                  {/* Customs Filter (الجمارك / الساحات) */}
                  <select
                    value={filters.customs}
                    onChange={(e) => { setFilters({ ...filters, customs: e.target.value }); setPage(1); }}
                    className="text-xs rounded-xl border border-sky-300 bg-sky-50/50 px-2.5 py-1.5 text-slate-700 outline-none focus:border-sky-500 cursor-pointer shrink-0 max-w-[130px] font-medium"
                    title={lang === 'ar' ? 'الجمارك / الساحات (صادر فقط)' : 'Customs (Export only)'}
                  >
                    <option value="">{lang === 'ar' ? 'الجمارك: الكل' : 'Customs: All'}</option>
                    {['الإسكندرية', 'الدخيلة', 'دمياط', 'بورسعيد غرب', 'بورسعيد شرق', 'السخنة', 'السويس', 'العاشر من رمضان', 'السادس من أكتوبر', 'سفاجا', 'نويبع', 'المطار'].map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </>
              )}

              {/* Missing Docs Filter */}
              <select
                value={filters.missingDocs}
                onChange={(e) => {
                  setFilters({ ...filters, missingDocs: e.target.value });
                  setPage(1);
                }}
                className={`text-xs rounded-xl border px-2.5 py-1.5 outline-none cursor-pointer shrink-0 min-w-[125px] max-w-[145px] font-medium transition ${filters.missingDocs
                  ? 'border-amber-500 bg-amber-50 text-amber-900 font-bold shadow-2xs'
                  : 'border-slate-300 bg-white text-slate-700 focus:border-sky-500'
                  }`}
                title={lang === 'ar' ? 'فلترة حسب المستندات الناقصة' : 'Filter by Missing Docs'}
              >
                <option value="">{lang === 'ar' ? 'المستندات: الكل' : 'Docs: All'}</option>
                <option value="yes">{lang === 'ar' ? 'يوجد نواقص' : 'Has Missing'}</option>
                <option value="no">{lang === 'ar' ? 'مكتملة (Clean)' : 'Clean'}</option>
              </select>

              {/* Created By / Inactive By Filter */}
              <select
                value={filters.createdBy}
                onChange={(e) => {
                  setFilters({ ...filters, createdBy: e.target.value });
                  setPage(1);
                }}
                className={`text-xs rounded-xl border px-2.5 py-1.5 outline-none cursor-pointer shrink-0 min-w-[135px] max-w-[165px] font-medium transition ${filters.createdBy
                  ? (currentDir === 'Deleted'
                    ? 'border-rose-500 bg-rose-50 text-rose-900 font-bold shadow-2xs'
                    : 'border-sky-500 bg-sky-50 text-sky-900 font-bold shadow-2xs')
                  : 'border-slate-300 bg-white text-slate-700 focus:border-sky-500'
                  }`}
                title={
                  currentDir === 'Deleted'
                    ? (lang === 'ar' ? 'فلترة حسب من أوقف العملية' : 'Filter by Inactive By')
                    : (lang === 'ar' ? 'فلترة حسب المُدخل' : 'Filter by Created By')
                }
              >
                <option value="">
                  {currentDir === 'Deleted'
                    ? (lang === 'ar' ? 'تم الإيقاف بواسطة: الكل' : 'Inactive By: All')
                    : (lang === 'ar' ? 'المُدخل: الكل' : 'Created By: All')}
                </option>
                {(fclOptions ? fclOptions.users : currentDir === 'Deleted' ? uniqueInactiveAuthors : uniqueCreators).map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>

              {/* Date Range Controls */}
              <div className="flex items-center gap-1.5 bg-slate-50 px-2.5 py-1 rounded-xl border border-slate-200 shrink-0 text-xs">
                <span className="text-[11px] font-bold text-slate-600 shrink-0">
                  {lang === 'ar' ? 'التاريخ:' : 'Date:'}
                </span>
                <select
                  value={filters.dateType}
                  onChange={(e) => { setFilters({ ...filters, dateType: e.target.value }); setPage(1); }}
                  className="text-xs rounded-lg border border-slate-300 bg-white px-2 py-1 text-slate-700 outline-none focus:border-sky-500 cursor-pointer max-w-[125px]"
                >
                  {currentDir === 'Deleted' && (
                    <option value="inactive">{lang === 'ar' ? 'تاريخ الإيقاف' : 'Inactive Date'}</option>
                  )}
                  <option value="created">{lang === 'ar' ? 'تاريخ الإنشاء' : 'Created Date'}</option>
                  <option value="reqDate">{lang === 'ar' ? 'تاريخ التحميل/التعتيق' : 'Req Date'}</option>
                  <option value="arrDate">{lang === 'ar' ? 'الوصول الفعلي' : 'Actual Arrival'}</option>
                  <option value="gateOut">{lang === 'ar' ? 'خروج بوابة العميل (Gate Out)' : 'Gate Out'}</option>
                  <option value="freeOrCut">{lang === 'ar' ? 'المهلة / Cut Off' : 'Free Time / Cut Off'}</option>
                  <option value="delivered">{lang === 'ar' ? 'تاريخ التسليم' : 'Delivered Date'}</option>
                  <option value="checkout">{lang === 'ar' ? 'سحب الميناء' : 'Port Checkout'}</option>
                  <option value="invRcv">{lang === 'ar' ? 'تاريخ استلام الفواتير' : 'Invoices Receive Date'}</option>
                  <option value="missRcv">{lang === 'ar' ? 'تاريخ استلام المستندات' : 'Receive Date Missing Docs'}</option>
                </select>
                <span className="text-[11px] text-slate-400">{lang === 'ar' ? 'من' : 'From'}</span>
                <input
                  type="date"
                  value={filters.dateFrom}
                  onChange={(e) => { setFilters({ ...filters, dateFrom: e.target.value }); setPage(1); }}
                  className="text-xs rounded-lg border border-slate-300 bg-white px-1.5 py-1 text-slate-700 outline-none focus:border-sky-500 w-[115px]"
                />
                <span className="text-[11px] text-slate-400">{lang === 'ar' ? 'إلى' : 'To'}</span>
                <input
                  type="date"
                  value={filters.dateTo}
                  onChange={(e) => { setFilters({ ...filters, dateTo: e.target.value }); setPage(1); }}
                  className="text-xs rounded-lg border border-slate-300 bg-white px-1.5 py-1 text-slate-700 outline-none focus:border-sky-500 w-[115px]"
                />
                {(filters.dateFrom || filters.dateTo) && (
                  <button
                    type="button"
                    onClick={() => { setFilters({ ...filters, dateFrom: '', dateTo: '' }); setPage(1); }}
                    className="p-0.5 text-slate-400 hover:text-slate-600 rounded cursor-pointer"
                    title="مسح التاريخ"
                  >
                    <X size={12} />
                  </button>
                )}
              </div>
            </div>
            )}
          </div>

          {/* 4. Operations & Trips Counter + Pagination Info (Active / Delivered grid summary; Inactive has its own footer pagination) */}
          {currentDir !== 'Deleted' && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-medium text-slate-500 px-1 pt-0.5">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-semibold text-slate-700">
                  {lang === 'ar'
                    ? `عدد العمليات: ${totalShipments}  ·  عدد الرحلات: ${totalTrips}`
                    : `${totalShipments} Operations  ·  ${totalTrips} Trips`}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <span>Shipments {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, totalShipments)} of {totalShipments} · Page {page}/{totalPages}</span>
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded border border-slate-200 bg-white px-2 py-0.5 disabled:opacity-40 cursor-pointer"
                >
                  ‹
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="rounded border border-slate-200 bg-white px-2 py-0.5 disabled:opacity-40 cursor-pointer"
                >
                  ›
                </button>
              </div>
            </div>
          )}
        </>
  );
}
