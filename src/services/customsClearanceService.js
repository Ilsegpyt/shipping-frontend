import api from './api';

// Report types and statuses exactly as the API sends them.
export const REPORT_TYPES = ['OceanImport', 'OceanExport', 'Domestic'];
export const SHIPMENT_STATUSES = ['Open', 'Closed'];
export const CONTAINER_TYPES = [
    'DryStandard20',
    'DryStandard40',
    'DryHigh40',
    'DryHigh45',
    'ReeferStandard20',
    'ReeferHigh40',
    'OpenTop20',
    'OpenTop40',
    'OpenTopHigh40',
    'FlatStandard40',
    'FlatHigh40',
    'Flat20',
    'Tank20',
    'Tank40',
];

const customsClearanceService = {
    // Server-side paging & search. status: 'Open' (table) | 'Closed' (archive).
    // alert: EtaSoon | EtaOverdue | FreeTimeSoon | FreeTimeExpired | Any (Open Ocean Import only).
    // rulesJson: JSON string of [{ k, v, join: 'AND' | 'OR' | 'NOT' }] (keys = lib/core.js field keys), evaluated in SQL.
    // sortBy / sortDirection ('asc' | 'desc'): sorted in SQL over all pages; empty sortBy = default order.
    getAll: async ({ reportType, status = 'Open', pageNumber = 1, pageSize = 20, search = '', alert = '', rulesJson = '', sortBy = '', sortDirection = '', signal } = {}) => {
        const params = { reportType, status, pageNumber, pageSize };

        if (search && search.trim()) {
            params.search = search.trim();
        }

        if (alert) {
            params.alert = alert;
        }

        if (rulesJson) params.rulesJson = rulesJson;
        if (sortBy) {
            params.sortBy = sortBy;
            params.sortDirection = sortDirection || 'asc';
        }

        const response = await api.get('/api/customs-clearance/shipments', { params, signal });
        return response.data;
    },

    // Dashboard dataset: every active shipment (Open + Closed) of one report, unpaged (same JSON as getAll rows, no alerts).
    getDashboardShipments: async ({ reportType = '', signal } = {}) => {
        const params = {};
        if (reportType) params.reportType = reportType;
        const response = await api.get('/api/customs-clearance/dashboard/shipments', { params, signal });
        return Array.isArray(response.data) ? response.data : [];
    },

    // Rule dropdown values that exist on shipments of one tab (not the master lookups):
    // { clients: [{ id, name }], pods, pols, shippingLines, terminals, containerTypes, clearanceTypes, tracks, currentStages, customsAreas, certificationTypes }
    getFilterOptions: async ({ reportType = '', status = '', isDeleted = false, signal } = {}) => {
        const params = { isDeleted };
        if (reportType) params.reportType = reportType;
        if (status) params.status = status;
        const response = await api.get('/api/customs-clearance/filter-options', { params, signal });
        return response.data;
    },

    getById: async (id) => {
        const response = await api.get(`/api/customs-clearance/shipments/${id}`);
        return response.data;
    },

    // Soft lock (one editor at a time). lock = acquire / renew (409 { error, lockedByName } while someone else holds it).
    lock: async (id) => (await api.post(`/api/customs-clearance/shipments/${id}/lock`)).data,
    unlock: async (id, force = false) => (await api.post(`/api/customs-clearance/shipments/${id}/unlock`, { force })).data,
    takeOver: async (id) => (await api.post(`/api/customs-clearance/shipments/${id}/take-over`)).data,

    create: async (payload) => {
        const response = await api.post('/api/customs-clearance/shipments', payload);
        return response.data;
    },

    update: async (id, payload) => {
        const response = await api.put(`/api/customs-clearance/shipments/${id}`, payload);
        return response.data;
    },

    // One-way. There is no reopen and no delete.
    close: async (id) => {
        const response = await api.post(`/api/customs-clearance/shipments/${id}/close`);
        return response.data;
    },

    // COST STATUS of closed Ocean Import shipments: Sent first, then Received by a different user.
    markCostSent: async (id) => {
        const response = await api.post(`/api/customs-clearance/shipments/${id}/cost-sent`);
        return response.data;
    },

    markCostReceived: async (id) => {
        const response = await api.post(`/api/customs-clearance/shipments/${id}/cost-received`);
        return response.data;
    },

    getUpdates: async (id, houseId = null) => {
        const response = await api.get(`/api/customs-clearance/shipments/${id}/updates`, { params: houseId ? { houseId } : undefined });
        return response.data;
    },

    addUpdate: async (id, updateText, houseId = null) => {
        const response = await api.post(`/api/customs-clearance/shipments/${id}/updates`, { updateText, houseId });
        return response.data;
    },

    // Ocean Import supplementary data (Open and Closed): shipment fields once, then one entry per house with its docsUpdates.
    getSupplementary: async (id) => (await api.get(`/api/customs-clearance/shipments/${id}/supplementary`)).data,

    // payload.version = the version that was loaded; refused when someone else saved in between.
    updateSupplementary: async (id, payload) => {
        await api.put(`/api/customs-clearance/shipments/${id}/supplementary`, payload);
    },

    // Append-only "Received DOCS" daily update of one house.
    addDocsUpdate: async (id, houseId, updateText) => {
        await api.post(`/api/customs-clearance/shipments/${id}/supplementary/docs-updates`, { houseId, updateText });
    },

    // { clients: [{id, name}], ports: [{id, name, code}], shippingLines: [{id, name, abbreviation}],
    //   terminals: [{id, name}], containerTypes: string[], clearanceTypes: string[], certificationTypes: string[] }
    getLookups: async () => {
        const response = await api.get('/api/customs-clearance/lookups');
        return response.data;
    },

    // Soft delete: moves the shipment to the read-only Inactive archive (no reactivate).
    deactivate: async (id) => {
        const response = await api.delete(`/api/customs-clearance/shipments/${id}`);
        return response.data;
    },

    // Inactive archive page (server-side paging, newest deactivated first). reportType '' = all reports.
    // dateType: 'Inactive' | 'Created'; dateFrom / dateTo: 'YYYY-MM-DD' (Cairo days, inclusive).
    getInactive: async ({ reportType = '', pageNumber = 1, pageSize = 20, search = '', inactiveBy = '', dateType = 'Inactive', dateFrom = '', dateTo = '', signal } = {}) => {
        const params = { isDeleted: true, pageNumber, pageSize, dateType };
        if (reportType) params.reportType = reportType;
        if (search && search.trim()) params.search = search.trim();
        if (inactiveBy) params.inactiveBy = inactiveBy;
        if (dateFrom) params.dateFrom = dateFrom;
        if (dateTo) params.dateTo = dateTo;

        const response = await api.get('/api/customs-clearance/shipments', { params, signal });
        return response.data;
    },

    // Distinct "Inactive by" names for the archive filter.
    getInactiveBy: async (reportType = '', { signal } = {}) => {
        const response = await api.get('/api/customs-clearance/shipments/inactive-by', {
            params: reportType ? { reportType } : {},
            signal,
        });
        return response.data;
    },

    // { open, closed, inactive } x { oceanImport, oceanExport, domestic, total }: one grouped count, no rows.
    getCounts: async () => {
        const response = await api.get('/api/customs-clearance/counts');
        return response.data;
    },

    // Customs Finance (Open Ocean Import, Cairo dates). kind: Arrival | Release; tab: Forecast | Request | Approved | Excluded.
    // A row id is the shipment id for Arrival and the house id for Release (one row per house); every action below takes that id.
    // Answer: { items, totalCount, pageNumber, pageSize, today, kind, totals: { egp, eur, usd, extraTotals }, activeExtraCurrencies }.
    getFinance: async ({ kind = 'Arrival', tab = 'Forecast', pageNumber = 1, pageSize = 20, search = '', signal } = {}) => {
        const params = { kind, tab, pageNumber, pageSize };
        if (search && search.trim()) params.search = search.trim();
        const response = await api.get('/api/customs-clearance/finance', { params, signal });
        return response.data;
    },

    // { today, kind, forecast, request, approved, excluded, history }
    getFinanceCounts: async ({ kind = 'Arrival', signal } = {}) => {
        const response = await api.get('/api/customs-clearance/finance/counts', { params: { kind }, signal });
        return response.data;
    },

    // History (approval batches): { items: [batch with items], totalCount, pageNumber, pageSize, kind, activeExtraCurrencies }
    // fromDate / toDate: optional 'YYYY-MM-DD' (Cairo days, inclusive) on the batch approval date.
    getFinanceHistory: async ({ kind = 'Arrival', pageNumber = 1, pageSize = 20, search = '', fromDate = '', toDate = '', signal } = {}) => {
        const params = { kind, pageNumber, pageSize };
        if (search && search.trim()) params.search = search.trim();
        if (fromDate) params.fromDate = fromDate;
        if (toDate) params.toDate = toDate;
        const response = await api.get('/api/customs-clearance/finance/history', { params, signal });
        return response.data;
    },

    approveFinance: async (id, note = '', kind = 'Arrival') => {
        await api.post(`/api/customs-clearance/finance/${id}/approve`, { kind, note: note.trim() || null });
    },

    // mode: 'Defer' only (deferredUntilDate 'YYYY-MM-DD', after today)
    excludeFinance: async (id, { kind = 'Arrival', mode, deferredUntilDate = null, note = '' }) => {
        await api.post(`/api/customs-clearance/finance/${id}/exclude`, {
            kind,
            mode,
            deferredUntilDate: mode === 'Defer' ? deferredUntilDate : null,
            note: note.trim() || null,
        });
    },

    // { kind, items: [{ itemName, egp, eur, usd, extraAmounts: [{ currencyCode, amount }] }] }: numbers or null (blank).
    // The list replaces the stored items. Arrival is one DTHC item; Release has 0..50 items, each with its own currencies.
    // Not allowed on approved / disbursed requests.
    updateFinanceAmounts: async (id, { kind = 'Arrival', items = [] } = {}) => {
        await api.put(`/api/customs-clearance/finance/${id}/amounts`, { kind, items });
    },

    restoreFinance: async (id, kind = 'Arrival') => {
        await api.post(`/api/customs-clearance/finance/${id}/restore`, { kind });
    },

    // Approved Requests -> History. Answer: the created batch (with referenceNumber).
    approveFinanceBatch: async ({ kind = 'Arrival', ids = [], note = '' }) => {
        const response = await api.post('/api/customs-clearance/finance/batches/approve', {
            kind,
            ids,
            note: note.trim() || null,
        });
        return response.data;
    },

    // { today, etaSoon, etaOverdue, freeTimeSoon, freeTimeExpired, total } over all Open Ocean Import shipments.
    getAlertsSummary: async () => {
        const response = await api.get('/api/customs-clearance/alerts/summary');
        return response.data;
    },
};

export const CUSTOMS_PERMISSIONS = {
    view: 'customsclearance.shipments.view',
    create: 'customsclearance.shipments.create',
    edit: 'customsclearance.shipments.edit',
    close: 'customsclearance.shipments.close',
    delete: 'customsclearance.shipments.delete',
    takeOver: 'customsclearance.shipments.takeover',
    financeView: 'customsclearance.finance.view',
    financeEdit: 'customsclearance.finance.edit',
    costSent: 'customsclearance.coststatus.sent',
    costReceived: 'customsclearance.coststatus.received',
    // Report-type scopes (Data Entry, Closed and Inactive archives) + the Customs Dashboard.
    oceanImportView: 'customsclearance.oceanimport.view',
    oceanExportView: 'customsclearance.oceanexport.view',
    domesticView: 'customsclearance.domestic.view',
    dashboardView: 'customsclearance.dashboard.view',
};

// ReportType -> scope permission (same rule as the API's CustomsReportAccess).
export const CUSTOMS_REPORT_SCOPE_PERMISSIONS = {
    OceanImport: CUSTOMS_PERMISSIONS.oceanImportView,
    OceanExport: CUSTOMS_PERMISSIONS.oceanExportView,
    Domestic: CUSTOMS_PERMISSIONS.domesticView,
};

// The three scoped executive roles: capped Excel exports.
export const CUSTOMS_EXECUTIVE_ROLES = [
    'Import Customs Clearance Operation Executive',
    'Export Customs Clearance Operation Executive',
    'Domestic Customs Clearance Operation Executive',
];

export const SUPERVISOR_CUSTOMS_ROLE = 'Supervisor Customs Clearance Operation';

export const isSuperAdminUser = (user) =>
    Boolean(
        user?.isSuperAdmin ||
        user?.role === 'SuperAdmin' ||
        user?.roleName === 'Super Admin'
    );

// Same rule as transportersService.hasPermission.
export const hasPermission = (user, permission) =>
    Boolean(
        isSuperAdminUser(user) ||
        user?.permissions?.includes(permission)
    );

// Report types the user may open, in display order. Super Admin gets all three.
export const getAllowedCustomsReportTypes = (user) =>
    REPORT_TYPES.filter((reportType) =>
        hasPermission(user, CUSTOMS_REPORT_SCOPE_PERMISSIONS[reportType])
    );

export const canAccessCustomsReportType = (user, reportType) =>
    Boolean(
        CUSTOMS_REPORT_SCOPE_PERMISSIONS[reportType] &&
        hasPermission(user, CUSTOMS_REPORT_SCOPE_PERMISSIONS[reportType])
    );

// Customs Dashboard: Super Admin, or a role granted customsclearance.dashboard.view
// (same rule as GET /api/customs-clearance/dashboard/shipments). Not the customs supervisor for now.
export const canViewCustomsDashboard = (user) =>
    Boolean(
        isSuperAdminUser(user) ||
        (hasPermission(user, CUSTOMS_PERMISSIONS.view) &&
            hasPermission(user, CUSTOMS_PERMISSIONS.dashboardView))
    );

const customsRoleNameOf = (user) => user?.roleName || user?.role || '';

// Temporary frontend-only gate: restrict Customs Finance to Super Admin only.
export const canViewCustomsFinance = (user) =>
    Boolean(isSuperAdminUser(user));

// The three customs executives may export at most MAX_EXECUTIVE_EXCEL_SHIPMENTS shipments per Excel file;
// the supervisor and Super Admin are unlimited.
export const isRestrictedCustomsExecutive = (user) =>
    Boolean(
        !isSuperAdminUser(user) &&
        customsRoleNameOf(user) !== SUPERVISOR_CUSTOMS_ROLE &&
        CUSTOMS_EXECUTIVE_ROLES.includes(customsRoleNameOf(user))
    );

export default customsClearanceService;

// True while a soft lock taken at lockedAtUtc is still within its timeout. API times without a zone are UTC.
export const isLockActive = (lockedAtUtc, timeoutMinutes = 10) => {
    if (!lockedAtUtc) return false;
    const s = String(lockedAtUtc);
    const lockTime = new Date(/(Z|[+-]\d\d:?\d\d)$/.test(s) ? s : s + 'Z').getTime();
    if (Number.isNaN(lockTime)) return false;
    return Date.now() - lockTime < timeoutMinutes * 60 * 1000;
};
