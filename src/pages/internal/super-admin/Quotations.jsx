import { DashboardPagination, DashboardStatCard } from "../../../components/dashboard/DashboardUI";
import { DetailSkeleton } from "../../../components/dashboard/DashboardContentSkeleton";
import { TableSkeletonRows } from "../../../components/common/TableSkeleton";
import { DashboardPage, DashboardPageHeader, DashboardButton, DashboardToolbar, DashboardSearchField, DashboardTableSurface } from "../../../components/dashboard/DashboardUI";
import { useEffect, useMemo, useState } from 'react';
import {
    RefreshCw,
    Eye,
    X,
    FileText,
    Building2,
    Mail,
    Phone,
    MapPin,
    Calendar,
    Ship,
    MessageSquare,

} from 'lucide-react';

import api from '../../../services/api';
import { extractApiErrorMessage } from '../../../utils/errorUtils';

const PAGE_SIZE = 10;

function getValue(item, ...keys) {
    for (const key of keys) {
        if (
            item?.[key] !== undefined &&
            item?.[key] !== null
        ) {
            return item[key];
        }
    }

    return null;
}

function formatValue(value, fallback = '—') {
    if (
        value === undefined ||
        value === null ||
        value === ''
    ) {
        return fallback;
    }

    return String(value);
}

function formatDate(value) {
    if (!value) {
        return '—';
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return String(value);
    }

    return date.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
    });
}

function formatDateTime(value) {
    if (!value) {
        return '—';
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return String(value);
    }

    return date.toLocaleString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
}

function formatEnum(value) {
    if (
        value === undefined ||
        value === null ||
        value === ''
    ) {
        return '—';
    }

    if (typeof value === 'object') {
        return Object.values(value)
            .map((item) => formatEnum(item))
            .join(', ');
    }

    if (typeof value === 'string') {
        return value
            .replace(/([a-z])([A-Z])/g, '$1 $2')
            .replace(/[_-]/g, ' ')
            .trim();
    }

    return String(value);
}

function formatTransportModes(value) {
    if (
        value === undefined ||
        value === null ||
        value === ''
    ) {
        return '—';
    }

    if (Array.isArray(value)) {
        return value
            .map((item) => formatEnum(item))
            .join(', ');
    }

    if (typeof value === 'string') {
        return value
            .split(',')
            .map((item) => formatEnum(item.trim()))
            .filter(Boolean)
            .join(', ');
    }

    return formatEnum(value);
}

function getFullName(item) {
    const firstName = formatValue(
        getValue(item, 'firstName', 'FirstName'),
        ''
    );

    const lastName = formatValue(
        getValue(item, 'lastName', 'LastName'),
        ''
    );

    return `${firstName} ${lastName}`.trim() || '—';
}

function normalizeResponse(data) {
    if (Array.isArray(data)) {
        return {
            items: data,
            totalCount: data.length,
        };
    }

    return {
        items:
            data?.items ??
            data?.Items ??
            data?.data ??
            data?.Data ??
            [],
        totalCount:
            data?.totalCount ??
            data?.TotalCount ??
            data?.total ??
            data?.Total ??
            0,
    };
}

export default function Quotations() {
    const [quotations, setQuotations] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState('');

    const [search, setSearch] = useState('');
    const [debouncedSearch, setDebouncedSearch] = useState('');
    const [page, setPage] = useState(1);
    const [totalCount, setTotalCount] = useState(0);

    const [selectedQuotation, setSelectedQuotation] = useState(null);
    const [detailsLoading, setDetailsLoading] = useState(false);
    const [detailsError, setDetailsError] = useState('');

    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(search);
        }, 300);
        return () => clearTimeout(timer);
    }, [search]);

    useEffect(() => {
        setPage(1);
    }, [debouncedSearch]);



    const totalPages = Math.max(
        1,
        Math.ceil(totalCount / PAGE_SIZE)
    );

    const loadQuotations = async (isRefresh = false, pageNum = page, searchTerm = debouncedSearch) => {
        try {
            if (isRefresh) {
                setRefreshing(true);
            } else {
                setLoading(true);
            }

            setError('');

            const params = {
                PageNumber: pageNum,
                PageSize: PAGE_SIZE,
            };
            if (searchTerm && searchTerm.trim()) {
                params.Search = searchTerm.trim();
            }

            const response = await api.get(
                '/api/website/quote-requests',
                { params }
            );

            const result = normalizeResponse(response.data);

            setQuotations(result.items);
            setTotalCount(
                Number(result.totalCount) || result.items.length
            );
        } catch (err) {
            console.error(
                'Failed to load quotations:',
                err
            );

            setError(extractApiErrorMessage(err, 'Failed to load quotations.'));
            setQuotations([]);
            setTotalCount(0);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useEffect(() => {
        loadQuotations(false, page, debouncedSearch);
    }, [page, debouncedSearch]);

    const filteredQuotations = useMemo(() => {
        const value = search.trim().toLowerCase();
        if (!value) return quotations;

        return quotations.filter((quotation) => {
            const fullName = getFullName(quotation).toLowerCase();
            const company = formatValue(getValue(quotation, 'company', 'Company')).toLowerCase();
            const country = formatValue(getValue(quotation, 'country', 'Country')).toLowerCase();
            const email = formatValue(getValue(quotation, 'email', 'Email')).toLowerCase();
            const phone = formatValue(getValue(quotation, 'phone', 'Phone')).toLowerCase();
            const interestType = formatEnum(getValue(quotation, 'interestType', 'InterestType')).toLowerCase();

            return (
                fullName.includes(value) ||
                company.includes(value) ||
                country.includes(value) ||
                email.includes(value) ||
                phone.includes(value) ||
                interestType.includes(value)
            );
        });
    }, [quotations, search]);

    const openDetails = async (quotation) => {
        const id = getValue(
            quotation,
            'id',
            'Id'
        );

        if (!id) {
            return;
        }

        try {
            setDetailsLoading(true);
            setDetailsError('');

            const response = await api.get(
                `/api/website/quote-requests/${id}`
            );

            setSelectedQuotation(
                response.data?.data ??
                response.data?.Data ??
                response.data
            );
        } catch (err) {
            console.error(
                'Failed to load quotation details:',
                err
            );

            setDetailsError(extractApiErrorMessage(err, 'Failed to load quotation details.'));
        } finally {
            setDetailsLoading(false);
        }
    };

    const closeDetails = () => {
        setSelectedQuotation(null);
        setDetailsError('');
    };

    const goToPreviousPage = () => {
        setPage((current) =>
            Math.max(1, current - 1)
        );
    };

    const goToNextPage = () => {
        setPage((current) =>
            Math.min(totalPages, current + 1)
        );
    };

    return (
        <DashboardPage>
            <DashboardPageHeader title="Quotations" description="Manage and review quotation requests submitted through the ILS website." />

            {/* Stats */}
            <div className="grid grid-cols-1 gap-4">
                <DashboardStatCard label="Total Requests" value={<>{totalCount}</>} icon={FileText} />
            </div>

            {/* Main Card */}
            <DashboardTableSurface>
                {/* Toolbar */}
                <DashboardToolbar actions={
                    <DashboardButton icon={RefreshCw} onClick={() => loadQuotations(true)} disabled={refreshing}>Refresh</DashboardButton>
                }>
                    <DashboardSearchField
                        type="search"
                        value={search}
                        onChange={(event) => {
                            setSearch(event.target.value);
                            setPage(1);
                        }}
                        placeholder="Search by name, company, country, email, phone, or service..." title="Search by name, company, country, email, phone, or service"
                    />
                </DashboardToolbar>

                {/* Error */}
                {error && (
                    <div className="flex items-center justify-between border-b border-brand-danger-border bg-brand-danger-soft px-4 py-3 text-sm text-brand-danger">
                        <span>{error}</span>
                        <button
                            type="button"
                            onClick={() => setError('')}
aria-label="Dismiss error"
                             className="ils-dashboard-modal-close"
                        >
                            <X className="h-5 w-5" aria-hidden="true" />
                        </button>
                    </div>
                )}

                {/* Table */}
                <div className="overflow-x-auto">
                    <table className="min-w-full">
                        <thead>
                            <tr className="border-b border-brand-border bg-brand-surface-tint">
                                <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wide text-brand-muted">
                                    Customer
                                </th>

                                <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wide text-brand-muted">
                                    Company
                                </th>

                                <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wide text-brand-muted">
                                    Country
                                </th>

                                <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wide text-brand-muted">
                                    Contact
                                </th>

                                <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wide text-brand-muted">
                                    Interest
                                </th>

                                <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wide text-brand-muted">
                                    Transport Modes
                                </th>

                                <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wide text-brand-muted">
                                    Submitted
                                </th>

                                <th className="px-5 py-3 text-right text-xs font-semibold uppercase tracking-wide text-brand-muted">
                                    Actions
                                </th>
                            </tr>
                        </thead>

                        <tbody className="divide-y divide-brand-border">
                            {loading ? (
                                <TableSkeletonRows columns={8} label="Loading quotations..." />
                            ) : filteredQuotations.length === 0 ? (
                                <tr>
                                    <td
                                        colSpan="8"
                                        className="px-5 py-12 text-center"
                                    >
                                        <div className="flex flex-col items-center">
                                            <div className="flex h-12 w-12 items-center justify-center rounded-none bg-brand-surface-muted">
                                                <FileText className="h-5 w-5 text-brand-neutral" />
                                            </div>

                                            <p className="mt-3 text-sm font-medium text-brand-text">
                                                No quotation requests found
                                            </p>

                                            <p className="mt-1 text-sm text-brand-neutral">
                                                Try changing your search
                                                criteria.
                                            </p>
                                        </div>
                                    </td>
                                </tr>
                            ) : (
                                filteredQuotations.map(
                                    (quotation) => {
                                        const id =
                                            getValue(
                                                quotation,
                                                'id',
                                                'Id'
                                            );

                                        const name =
                                            getFullName(
                                                quotation
                                            );

                                        const company =
                                            formatValue(
                                                getValue(
                                                    quotation,
                                                    'company',
                                                    'Company'
                                                )
                                            );

                                        const country =
                                            formatValue(
                                                getValue(
                                                    quotation,
                                                    'country',
                                                    'Country'
                                                )
                                            );

                                        const email =
                                            formatValue(
                                                getValue(
                                                    quotation,
                                                    'email',
                                                    'Email'
                                                )
                                            );

                                        const phone =
                                            formatValue(
                                                getValue(
                                                    quotation,
                                                    'phone',
                                                    'Phone'
                                                )
                                            );

                                        const interestType =
                                            formatEnum(
                                                getValue(
                                                    quotation,
                                                    'interestType',
                                                    'InterestType'
                                                )
                                            );

                                        const transportModes =
                                            formatTransportModes(
                                                getValue(
                                                    quotation,
                                                    'transportModes',
                                                    'TransportModes'
                                                )
                                            );

                                        const createdAt =
                                            getValue(
                                                quotation,
                                                'createdAtUtc',
                                                'CreatedAtUtc'
                                            );

                                        return (
                                            <tr
                                                key={id}
                                                className="transition hover:bg-brand-surface-tint"
                                            >
                                                <td className="px-5 py-4">
                                                    <div className="font-medium text-brand-text">
                                                        {name}
                                                    </div>
                                                </td>

                                                <td className="px-5 py-4">
                                                    <div className="flex items-center gap-2 text-sm text-brand-text">
                                                        <Building2 className="h-4 w-4 text-brand-neutral" />
                                                        {company}
                                                    </div>
                                                </td>

                                                <td className="px-5 py-4">
                                                    <div className="flex items-center gap-2 text-sm text-brand-text">
                                                        <MapPin className="h-4 w-4 text-brand-neutral" />
                                                        {country}
                                                    </div>
                                                </td>

                                                <td className="px-5 py-4">
                                                    <div className="space-y-1">
                                                        <div className="flex items-center gap-2 text-xs text-brand-muted">
                                                            <Mail className="h-3.5 w-3.5 text-brand-neutral" />
                                                            <span className="max-w-[180px] truncate">
                                                                {email}
                                                            </span>
                                                        </div>

                                                        <div className="flex items-center gap-2 text-xs text-brand-muted">
                                                            <Phone className="h-3.5 w-3.5 text-brand-neutral" />
                                                            {phone}
                                                        </div>
                                                    </div>
                                                </td>

                                                <td className="px-5 py-4">
                                                    <span className="text-sm text-brand-text">
                                                        {interestType || '—'}
                                                    </span>
                                                </td>

                                                <td className="px-5 py-4">
                                                    <span className="text-sm text-brand-text">
                                                        {transportModes || '—'}
                                                    </span>
                                                </td>

                                                <td className="px-5 py-4">
                                                    <div className="flex items-center gap-2 text-sm text-brand-muted">
                                                        <Calendar className="h-4 w-4 text-brand-neutral" />
                                                        {formatDate(
                                                            createdAt
                                                        )}
                                                    </div>
                                                </td>

                                                <td className="px-5 py-4 text-right">
                                                    <DashboardButton
                                                        variant="secondary"
                                                        icon={Eye}
                                                        onClick={() => openDetails(quotation)}
                                                    >
                                                        View
                                                    </DashboardButton>
                                                </td>
                                            </tr>
                                        );
                                    }
                                )
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Pagination */}
                {!loading &&
                    filteredQuotations.length > 0 && (
                        <DashboardPagination
                            page={page}
                            totalPages={totalPages}
                            totalItems={totalCount}
                            pageSize={PAGE_SIZE}
                            onPrevious={goToPreviousPage}
                            onNext={goToNextPage}
                        />
                    )}
            </DashboardTableSurface>

            {/* Details Modal */}
            {(selectedQuotation ||
                detailsLoading ||
                detailsError) && (
                    <div
                        className="ils-dashboard-modal-overlay"
                        onMouseDown={(event) => {
                            if (
                                event.target ===
                                event.currentTarget
                            ) {
                                closeDetails();
                            }
                        }}
                    >
                        <div className="ils-dashboard-modal-panel ils-dashboard-details-modal">
                            {/* Modal Header */}
                            <div className="ils-dashboard-modal-header flex items-center justify-between">
                                <div>
                                    <h2 className="text-lg font-semibold text-brand-text">
                                        Quotation Details
                                    </h2>

                                    <p className="mt-1 text-sm text-brand-muted">
                                        Review the submitted quotation
                                        request.
                                    </p>
                                </div>

                                <button
                                    type="button"
                                    onClick={closeDetails}
                                    className="ils-dashboard-modal-close"
                                    aria-label="Close dialog"
                                >
                                    <X className="h-5 w-5" aria-hidden="true" />
                                </button>
                            </div>

                            {/* Modal Content */}
                            <div className="ils-dashboard-details-body">
                                {detailsLoading ? (
                                    <DetailSkeleton fields={8} label="Loading quotation details..." />
                                ) : detailsError ? (
                                    <div className="flex items-center justify-between rounded-none border border-brand-danger-border bg-brand-danger-soft p-4 text-sm text-brand-danger">
                                        <span>{detailsError}</span>
                                        <button
                                            type="button"
                                            onClick={() => setDetailsError('')}
                                            className="ils-dashboard-modal-close"
                                            aria-label="Close dialog"
                                        >
                                            <X className="h-5 w-5" aria-hidden="true" />
                                        </button>
                                    </div>
                                ) : selectedQuotation ? (
                                    <div className="space-y-6">
                                        {/* Customer */}
                                        <div>
                                            <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-brand-muted">
                                                Customer Information
                                            </h3>

                                            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                                <div className="ils-dashboard-detail-card">
                                                    <p className="ils-dashboard-detail-label">
                                                        Name
                                                    </p>

                                                    <p className="ils-dashboard-detail-value">
                                                        {getFullName(
                                                            selectedQuotation
                                                        )}
                                                    </p>
                                                </div>

                                                <div className="ils-dashboard-detail-card">
                                                    <p className="ils-dashboard-detail-label">
                                                        Company
                                                    </p>

                                                    <p className="ils-dashboard-detail-value">
                                                        {formatValue(
                                                            getValue(
                                                                selectedQuotation,
                                                                'company',
                                                                'Company'
                                                            )
                                                        )}
                                                    </p>
                                                </div>

                                                <div className="ils-dashboard-detail-card">
                                                    <p className="ils-dashboard-detail-label">
                                                        Country
                                                    </p>

                                                    <p className="ils-dashboard-detail-value">
                                                        {formatValue(
                                                            getValue(
                                                                selectedQuotation,
                                                                'country',
                                                                'Country'
                                                            )
                                                        )}
                                                    </p>
                                                </div>

                                                <div className="ils-dashboard-detail-card">
                                                    <p className="ils-dashboard-detail-label">
                                                        Phone
                                                    </p>

                                                    <p className="ils-dashboard-detail-value">
                                                        {formatValue(
                                                            getValue(
                                                                selectedQuotation,
                                                                'phone',
                                                                'Phone'
                                                            )
                                                        )}
                                                    </p>
                                                </div>

                                                <div className="rounded-none border border-brand-border bg-brand-surface-tint p-4 md:col-span-2">
                                                    <p className="ils-dashboard-detail-label">
                                                        Email
                                                    </p>

                                                    <p className="ils-dashboard-detail-value">
                                                        {formatValue(
                                                            getValue(
                                                                selectedQuotation,
                                                                'email',
                                                                'Email'
                                                            )
                                                        )}
                                                    </p>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Request */}
                                        <div>
                                            <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-brand-muted">
                                                Request Information
                                            </h3>

                                            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                                                <div className="rounded-none border border-brand-border p-4">
                                                    <div className="flex items-center gap-2">
                                                        <FileText className="h-4 w-4 text-brand-neutral" />

                                                        <p className="ils-dashboard-detail-label">
                                                            Interest Type
                                                        </p>
                                                    </div>

                                                    <p className="ils-dashboard-detail-value">
                                                        {formatEnum(
                                                            getValue(
                                                                selectedQuotation,
                                                                'interestType',
                                                                'InterestType'
                                                            )
                                                        )}
                                                    </p>
                                                </div>

                                                <div className="rounded-none border border-brand-border p-4">
                                                    <div className="flex items-center gap-2">
                                                        <Ship className="h-4 w-4 text-brand-neutral" />

                                                        <p className="ils-dashboard-detail-label">
                                                            Transport Modes
                                                        </p>
                                                    </div>

                                                    <p className="ils-dashboard-detail-value">
                                                        {formatTransportModes(
                                                            getValue(
                                                                selectedQuotation,
                                                                'transportModes',
                                                                'TransportModes'
                                                            )
                                                        )}
                                                    </p>
                                                </div>

                                                <div className="rounded-none border border-brand-border p-4">
                                                    <div className="flex items-center gap-2">
                                                        <FileText className="h-4 w-4 text-brand-neutral" />

                                                        <p className="ils-dashboard-detail-label">
                                                            Annual Shipments
                                                        </p>
                                                    </div>

                                                    <p className="ils-dashboard-detail-value">
                                                        {formatEnum(
                                                            getValue(
                                                                selectedQuotation,
                                                                'annualShipments',
                                                                'AnnualShipments'
                                                            )
                                                        )}
                                                    </p>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Message */}
                                        <div>
                                            <div className="mb-3 flex items-center gap-2">
                                                <MessageSquare className="h-4 w-4 text-brand-muted" />

                                                <h3 className="text-sm font-semibold uppercase tracking-wide text-brand-muted">
                                                    Message
                                                </h3>
                                            </div>

                                            <div className="ils-dashboard-detail-card">
                                                <p className="whitespace-pre-wrap text-sm leading-6 text-brand-text">
                                                    {formatValue(
                                                        getValue(
                                                            selectedQuotation,
                                                            'message',
                                                            'Message'
                                                        )
                                                    )}
                                                </p>
                                            </div>
                                        </div>

                                        {/* Meta */}
                                        <div className="border-t border-brand-border pt-5">
                                            <div className="flex items-center gap-2 text-sm text-brand-muted">
                                                <Calendar className="h-4 w-4" />

                                                <span>
                                                    Submitted:{' '}
                                                    <span className="font-medium text-brand-text">
                                                        {formatDateTime(
                                                            getValue(
                                                                selectedQuotation,
                                                                'createdAtUtc',
                                                                'CreatedAtUtc'
                                                            )
                                                        )}
                                                    </span>
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                ) : null}
                            </div>
                        </div>
                    </div>
                )}
        </DashboardPage>
    );
}