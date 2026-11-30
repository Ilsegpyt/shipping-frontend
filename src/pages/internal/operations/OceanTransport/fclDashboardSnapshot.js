import { elementToImage } from '../../../../utils/dashboardExport';

// FCL dashboard snapshot for PDF / Email, read from what AnalyticsTab has rendered (its KPIs, insights, filter rail
// and chart cards), so no calculation or filter state of the dashboard is touched or duplicated.
export const FCL_DASHBOARD_CAPTURE_ID = 'fclDashboardCapture';

const text = (el) => (el?.textContent || '').replace(/\s+/g, ' ').trim();

/** Active filters of the rail: "Label: selected option" for every select / input with a value. */
function filterSummary(root, lang) {
  const parts = [];
  root.querySelectorAll('.rail .fld').forEach((fld) => {
    const label = text(fld.querySelector('label'));
    const control = fld.querySelector('select, input');
    if (!label || !control || !control.value) return;
    const value = control.tagName === 'SELECT' ? text(control.selectedOptions?.[0]) : control.value;
    if (value) parts.push(`${label}: ${value}`);
  });
  return parts.length ? parts.join(' · ') : lang === 'ar' ? 'كل البيانات' : 'All data';
}

/** Chart cards: AnalyticsTab cards with a title (h4), outermost only. */
function chartCards(root) {
  const cards = [...root.querySelectorAll('div.rounded-xl')].filter((el) => el.querySelector(':scope > h4, :scope > div h4'));
  return cards.filter((el) => !cards.some((other) => other !== el && other.contains(el)));
}

/**
 * Collects the current FCL dashboard (direction tab, filters, KPIs, insights, charts).
 * Charts are rendered to images from the DOM; a card the browser cannot render is left out of the PDF.
 */
export async function collectFclDashboard({ lang = 'en', dashTab = 'Import' } = {}) {
  const root = document.getElementById(FCL_DASHBOARD_CAPTURE_ID);
  if (!root) throw new Error(lang === 'ar' ? 'لوحة التحليلات غير معروضة.' : 'The dashboard is not on screen.');
  const ar = lang === 'ar';
  const dirLabel = dashTab === 'Export' ? (ar ? 'الصادر' : 'Export') : dashTab === 'Import' ? (ar ? 'الوارد' : 'Import') : dashTab;

  const kpis = [...root.querySelectorAll('.kpis .kpi')].map((k) => ({
    label: text(k.querySelector('.k-label')),
    value: text(k.querySelector('.k-val')),
    sub: text(k.querySelector('.k-sub')),
  })).filter((k) => k.label || k.value);

  const insights = [...root.querySelectorAll('.insights li')].map(text).filter(Boolean);

  const charts = [];
  for (const card of chartCards(root)) {
    const image = await elementToImage(card);
    if (image) charts.push({ title: text(card.querySelector('h4')), image });
  }

  const now = new Date().toLocaleString(ar ? 'ar-EG' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' });
  return {
    brand: ar ? 'ILS مصر · النقل البحري FCL' : 'ILS Egypt · FCL Ocean Transport',
    title: ar ? `لوحة تحليلات FCL — ${dirLabel}` : `FCL Dashboard — ${dirLabel}`,
    meta: (ar ? 'تاريخ الإصدار: ' : 'Generated: ') + now,
    filters: (ar ? 'الفلاتر: ' : 'Filters: ') + filterSummary(root, lang),
    kpis,
    insightsTitle: ar ? 'رؤى تلقائية' : 'Auto insights',
    insights,
    charts,
  };
}
