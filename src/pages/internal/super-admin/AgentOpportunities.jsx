import { DashboardPagination, DashboardStatCard } from "../../../components/dashboard/DashboardUI";

import { DetailSkeleton } from "../../../components/dashboard/DashboardContentSkeleton";
import { TableSkeletonRows } from "../../../components/common/TableSkeleton";
import {
    DashboardPage,
    DashboardPageHeader,
    DashboardButton,
    DashboardToolbar,
    DashboardSearchField,
    DashboardTableSurface,
} from "../../../components/dashboard/DashboardUI";

import "../../../components/dashboard/management-agent-opportunities.css";

import { useEffect, useMemo, useState } from 'react';

import {
    RefreshCw,
    Eye,
    X,
    MapPin,
    Users,
    BriefcaseBusiness,
    Mail,
    Phone,
    CalendarDays,

    MessageSquare,
} from 'lucide-react';

import api from '../../../services/api';
import { extractApiErrorMessage } from '../../../utils/errorUtils';

const PAGE_SIZE = 10;

export default function AgentOpportunities() {
    const [applications, setApplications] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const [searchTerm, setSearchTerm] = useState('');
    const [debouncedSearch, setDebouncedSearch] = useState('');
    const [pageNumber, setPageNumber] = useState(1);
    const [totalCount, setTotalCount] = useState(0);

    const [selectedApplication, setSelectedApplication] =
        useState(null);

    const [detailsLoading, setDetailsLoading] = useState(false);

    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(searchTerm);
        }, 300);

        return () => clearTimeout(timer);
    }, [searchTerm]);

    useEffect(() => {
        setPageNumber(1);
    }, [debouncedSearch]);

    const loadApplications = async (
        page = pageNumber,
        search = debouncedSearch
    ) => {
        try {
            setLoading(true);
            setError('');

            const params = {
                PageNumber: page,
                PageSize: PAGE_SIZE,
            };

            if (search && search.trim()) {
                params.Search = search.trim();
            }

            const response = await api.get(
                '/api/website/agent-applications',
                { params }
            );

            const data = response.data;

            setApplications(data?.items ?? []);
            setTotalCount(data?.totalCount ?? 0);

        } catch (err) {
            console.error(
                'Failed to load agent opportunities:',
                err
            );

            setError(
                extractApiErrorMessage(
                    err,
                    'Failed to load agent opportunities.'
                )
            );

        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadApplications(pageNumber, debouncedSearch);
    }, [pageNumber, debouncedSearch]);

    const filteredApplications = useMemo(() => {
        const term = searchTerm.trim().toLowerCase();

        if (!term) return applications;

        return applications.filter((application) => {
            return [
                application.firstName,
                application.lastName,
                `${application.firstName || ''} ${application.lastName || ''}`,
                application.email,
                application.country,
                application.city,
                application.mainIndustry,
                application.phone,
                application.message,
            ]
                .filter(Boolean)
                .some((value) =>
                    String(value).toLowerCase().includes(term)
                );
        });
    }, [applications, searchTerm]);

    const totalPages = Math.max(
        1,
        Math.ceil(totalCount / PAGE_SIZE)
    );

    const openDetails = async (application) => {
        try {
            setDetailsLoading(true);
            setSelectedApplication(null);

            const response = await api.get(
                `/api/website/agent-applications/${application.id}`
            );

            setSelectedApplication(response.data);

        } catch (err) {
            console.error(
                'Failed to load agent application:',
                err
            );

            setError(
                extractApiErrorMessage(
                    err,
                    'Failed to load application details.'
                )
            );

        } finally {
            setDetailsLoading(false);
        }
    };

    const closeDetails = () => {
        if (detailsLoading) {
            return;
        }

        setSelectedApplication(null);
    };

    const formatDate = (value) => {
        if (!value) {
            return '—';
        }

        const date = new Date(value);

        if (Number.isNaN(date.getTime())) {
            return value;
        }

        return date.toLocaleDateString('en-GB', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
        });
    };

    const formatPhone = (application) => {
        if (!application.phone) {
            return '—';
        }

        return `${application.countryCode ?? ''} ${application.phone
            }`.trim();
    };

    return (
        <DashboardPage className="ils-agent-opportunities">

            {/* Page Header */}
            <DashboardPageHeader
                title="Agent Opportunities"
                description="Manage and review agent opportunity applications."
            />

            {/* Statistics */}
<div className="mb-5 grid grid-cols-1 gap-3 md:grid-cols-3">

    <DashboardStatCard label="Total Applications" value={<>{totalCount}</>} icon={Users} />

    <DashboardStatCard label="Current Page" value={<>{filteredApplications.length}</>} icon={BriefcaseBusiness} />

    <DashboardStatCard label="Page" value={<>{pageNumber} / {totalPages}</>} icon={MapPin} />

</div>

            {/* Main Table */}
            <DashboardTableSurface>

                {/* Toolbar */}
                <DashboardToolbar
                    className="ils-dashboard-toolbar--embedded"
                    actions={
                        <DashboardButton
                            variant="secondary"
                            onClick={() => loadApplications(pageNumber)}
                            disabled={loading}
                        >
                            <RefreshCw
                                className={`h-4 w-4 ${
                                    loading ? 'animate-spin' : ''
                                }`}
                            />
                            Refresh
                        </DashboardButton>
                    }
                >
                    <DashboardSearchField
                        value={searchTerm}
                        onChange={(event) =>
                            setSearchTerm(event.target.value)
                        }
                        placeholder="Search by name, country, city, email, phone, or industry..."
                        title="Search agent applications"
                    />
                </DashboardToolbar>

                {/* Error */}
                {error && (
                    <div className="flex items-center justify-between border-b border-brand-danger-soft bg-brand-danger-soft px-4 py-3 text-sm text-brand-danger">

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
                            <tr className="border-b border-brand-border bg-brand-surface-tint/70">

                                <th className="px-4 py-3 text-left">
                                    Applicant
                                </th>

                                <th className="px-4 py-3 text-left">
                                    Location
                                </th>

                                <th className="px-4 py-3 text-left">
                                    Contact
                                </th>

                                <th className="px-4 py-3 text-left">
                                    Industry
                                </th>

                                <th className="px-4 py-3 text-left">
                                    Submitted
                                </th>

                                <th className="px-4 py-3 text-right">
                                    Actions
                                </th>

                            </tr>
                        </thead>

                        <tbody>

                            {loading ? (

                                <TableSkeletonRows
                                    columns={6}
                                    label="Loading agent opportunities..."
                                />

                            ) : filteredApplications.length === 0 ? (

                                <tr>
                                    <td
                                        colSpan="6"
                                        className="px-4 py-12 text-center"
                                    >
                                        <div className="flex flex-col items-center">

                                            <div className="mb-3 flex h-10 w-10 items-center justify-center bg-brand-surface-tint text-brand-neutral">
                                                <BriefcaseBusiness className="h-5 w-5" />
                                            </div>

                                            <p className="text-sm font-medium text-brand-text">
                                                No applications found
                                            </p>

                                            <p className="mt-1 text-xs text-brand-neutral">
                                                No agent opportunity
                                                applications match your
                                                search.
                                            </p>

                                        </div>
                                    </td>
                                </tr>

                            ) : (

                                filteredApplications.map((application) => (

                                    <tr
                                        key={application.id}
                                        className="border-b border-brand-border last:border-b-0"
                                    >

                                        {/* Applicant */}
                                        <td className="px-4 py-3">
                                            <div className="ils-dashboard-stat-content">

                                                <div className="flex h-8 w-8 shrink-0 items-center justify-center bg-brand-surface-tint text-brand-muted">
                                                    <Users className="h-4 w-4" />
                                                </div>

                                                <div>
                                                    <p className="text-sm font-medium text-brand-text">
                                                        {application.firstName}{' '}
                                                        {application.lastName}
                                                    </p>

                                                    <p className="mt-0.5 text-xs text-brand-neutral">
                                                        #{application.id}
                                                    </p>
                                                </div>

                                            </div>
                                        </td>

                                        {/* Location */}
                                        <td className="px-4 py-3">
                                            <div>

                                                <p className="text-sm text-brand-muted">
                                                    {application.city},{' '}
                                                    {application.country}
                                                </p>

                                                <p className="mt-0.5 max-w-xs truncate text-xs text-brand-neutral">
                                                    {application.address}
                                                </p>

                                            </div>
                                        </td>

                                        {/* Contact */}
                                        <td className="px-4 py-3">
                                            <div className="space-y-0.5">

                                                <p className="ils-dashboard-stat-label">
                                                    {application.email}
                                                </p>

                                                <p className="text-xs text-brand-neutral">
                                                    {formatPhone(application)}
                                                </p>

                                            </div>
                                        </td>

                                        {/* Industry */}
                                        <td className="px-4 py-3">
                                            <span className="text-sm text-brand-text">
                                                {application.mainIndustry || '—'}
                                            </span>
                                        </td>

                                        {/* Submitted */}
                                        <td className="px-4 py-3">
                                            <p className="ils-dashboard-stat-label">
                                                {formatDate(application.createdAtUtc)}
                                            </p>
                                        </td>

                                        {/* Actions */}
                                        <td className="px-4 py-3 text-right">
                                            <DashboardButton
                                                variant="secondary"
                                                icon={Eye}
                                                onClick={() => openDetails(application)}
                                            >
                                                View
                                            </DashboardButton>
                                        </td>

                                    </tr>

                                ))

                            )}

                        </tbody>

                    </table>
                </div>

                {/* Pagination */}
                {!loading && (
                    <DashboardPagination
                        page={pageNumber}
                        totalPages={totalPages}
                        totalItems={totalCount}
                        pageSize={PAGE_SIZE}
                        onPrevious={() => setPageNumber((current) => Math.max(1, current - 1))}
                        onNext={() => setPageNumber((current) => Math.min(totalPages, current + 1))}
                        disabled={loading}
                    />
                )}

            </DashboardTableSurface>

            {/* Details Modal */}
            {(selectedApplication || detailsLoading) && (
                <div className="ils-dashboard-modal-overlay">

                    <div
                        className="ils-dashboard-modal-panel ils-dashboard-details-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="agent-details-title"
                    >

                        {/* Modal Header */}
                        <div className="ils-dashboard-modal-header">

                            <div>
                                <h2 id="agent-details-title">
                                    Agent Opportunity Details
                                </h2>

                                <p>
                                    Review the submitted agent opportunity application.
                                </p>
                            </div>

                            <button
                                type="button"
                                onClick={closeDetails}
                                disabled={detailsLoading}
                                className="ils-dashboard-modal-close"
                                aria-label="Close dialog"
                            >
                                <X
                                    className="h-5 w-5"
                                    aria-hidden="true"
                                />
                            </button>

                        </div>

                        {/* Modal Body */}
                        <div className="ils-dashboard-details-body">

                            {detailsLoading ? (

                                <DetailSkeleton
                                    fields={6}
                                    label="Loading application details..."
                                />

                            ) : selectedApplication ? (

                                <div className="space-y-6">

                                    {/* Application Information */}
                                    <div>

                                        <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-brand-muted">
                                            Application Information
                                        </h3>

                                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">

                                            {/* Applicant */}
                                            <div className="ils-dashboard-detail-card">

                                                <div className="flex items-center gap-2">
                                                    <Users className="h-4 w-4 text-brand-neutral" />

                                                    <p className="ils-dashboard-detail-label">
                                                        Applicant
                                                    </p>
                                                </div>

                                                <p className="ils-dashboard-detail-value">
                                                    {selectedApplication.firstName}{' '}
                                                    {selectedApplication.lastName}
                                                </p>

                                                <p className="mt-1 text-xs text-brand-neutral">
                                                    Application #{selectedApplication.id}
                                                </p>

                                            </div>

                                            {/* Industry */}
                                            <div className="ils-dashboard-detail-card">

                                                <div className="flex items-center gap-2">
                                                    <BriefcaseBusiness className="h-4 w-4 text-brand-neutral" />

                                                    <p className="ils-dashboard-detail-label">
                                                        Industry
                                                    </p>
                                                </div>

                                                <p className="ils-dashboard-detail-value">
                                                    {selectedApplication.mainIndustry}
                                                </p>

                                            </div>

                                            {/* Email */}
                                            <div className="ils-dashboard-detail-card">

                                                <div className="flex items-center gap-2">
                                                    <Mail className="h-4 w-4 text-brand-neutral" />

                                                    <p className="ils-dashboard-detail-label">
                                                        Email
                                                    </p>
                                                </div>

                                                <p className="ils-dashboard-detail-value break-all">
                                                    {selectedApplication.email}
                                                </p>

                                            </div>

                                            {/* Phone */}
                                            <div className="ils-dashboard-detail-card">

                                                <div className="flex items-center gap-2">
                                                    <Phone className="h-4 w-4 text-brand-neutral" />

                                                    <p className="ils-dashboard-detail-label">
                                                        Phone
                                                    </p>
                                                </div>

                                                <p className="ils-dashboard-detail-value">
                                                    {formatPhone(selectedApplication)}
                                                </p>

                                            </div>

                                            {/* Location */}
                                            <div className="ils-dashboard-detail-card md:col-span-2">

                                                <div className="flex items-center gap-2">
                                                    <MapPin className="h-4 w-4 text-brand-neutral" />

                                                    <p className="ils-dashboard-detail-label">
                                                        Location
                                                    </p>
                                                </div>

                                                <p className="ils-dashboard-detail-value">
                                                    {selectedApplication.city},{' '}
                                                    {selectedApplication.country}
                                                </p>

                                                <p className="mt-1 text-sm text-brand-muted">
                                                    {selectedApplication.address}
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
                                                {selectedApplication.message}
                                            </p>

                                        </div>

                                    </div>

                                    {/* Submitted Date */}
                                    <div className="border-t border-brand-border pt-5">

                                        <div className="flex items-center gap-2 text-sm text-brand-muted">

                                            <CalendarDays className="h-4 w-4" />

                                            <span>
                                                Submitted:{' '}

                                                <span className="font-medium text-brand-text">
                                                    {formatDate(
                                                        selectedApplication.createdAtUtc
                                                    )}
                                                </span>

                                            </span>

                                        </div>

                                    </div>

                                </div>

                            ) : null}

                        </div>

                        {/* Modal Footer */}
                        {!detailsLoading && selectedApplication && (
                            <div className="ils-dashboard-modal-footer">

                                <DashboardButton
                                    variant="secondary"
                                    onClick={closeDetails}
                                >
                                    Close
                                </DashboardButton>

                            </div>
                        )}

                    </div>

                </div>
            )}

        </DashboardPage>
    );
}
