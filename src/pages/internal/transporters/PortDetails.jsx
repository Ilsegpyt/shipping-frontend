
import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';

import {
    AlertTriangle,
    Anchor,
    ArrowLeft,
    CheckCircle2,
    Pencil,
    Plus,
    Clock,
    AlertCircle,
} from 'lucide-react';

import {
    DashboardPage,
    DashboardButton,
    DashboardTableSurface,
    DashboardStatusBadge,
} from '../../../components/dashboard/DashboardUI';

import { useAuth } from '../../../auth/AuthContext';
import { getCustomers } from '../../../services/customersService';

import transportersService, {
    TRANSPORTER_PERMISSIONS,
    formatDate,
    formatEgp,
    hasPermission,
} from '../../../services/transportersService';

import { extractApiErrorMessage } from '../../../utils/errorUtils';

import ClientExceptionFormModal from './components/ClientExceptionFormModal';
import ModalShell from './components/ModalShell';
import PortCoverageFormModal from './components/PortCoverageFormModal';

import { buildRateMatrix } from './components/rateMatrix';

const CUSTOMERS_PAGE_SIZE = 100;
const CUSTOMERS_MAX_PAGES = 20;

const loadAllCustomers = async () => {
    const all = [];

    for (let page = 1; page <= CUSTOMERS_MAX_PAGES; page++) {
        const result = await getCustomers(
            page,
            CUSTOMERS_PAGE_SIZE
        );

        all.push(...(result.items ?? []));

        if (page >= (result.totalPages ?? 1)) break;
    }

    return all;
};

const getExceptionStatus = (ex, now) => {
    if (!ex.isActive) return 'Inactive';
    if (new Date(ex.validToUtc) < now) return 'Expired';
    if (new Date(ex.validFromUtc) > now) return 'Upcoming';

    return 'Active';
};

const EXCEPTION_STATUS_STYLES = {
    Active: 'positive',
    Upcoming: 'neutral',
    Expired: 'negative',
    Inactive: 'negative',
};

function Condition({ label, value }) {
    return (
        <div className="min-w-0">
            <div className="text-xs font-semibold uppercase tracking-wide text-brand-muted">
                {label}
            </div>

            <div className="mt-1 break-words text-sm font-medium text-brand-text">
                {value}
            </div>
        </div>
    );
}

const thClass =
    'whitespace-nowrap px-6 py-3 text-xs font-semibold uppercase tracking-wider text-brand-muted';

export default function PortDetails() {
    const { id, portCoverageId } = useParams();
    const { user } = useAuth();

    const canEdit = hasPermission(
        user,
        TRANSPORTER_PERMISSIONS.edit
    );

    const canApprove = hasPermission(
        user,
        TRANSPORTER_PERMISSIONS.approveRates
    );

    const canViewCustomers = hasPermission(
        user,
        'customers.view'
    );

    const [reloadToken, setReloadToken] = useState(0);

    const requestKey =
        `${id}|${portCoverageId}|${reloadToken}`;

    const [loaded, setLoaded] = useState({
        key: null,
        port: null,
        transporterName: '',
        error: '',
    });

    const loading = loaded.key !== requestKey;
    const port = loaded.port;

    const [customers, setCustomers] = useState({
        items: [],
        error: '',
    });

    const [activeTab, setActiveTab] = useState('rates');
    const [editingPort, setEditingPort] = useState(false);

    const [exceptionModalOpen, setExceptionModalOpen] =
        useState(false);

    const [approveOpen, setApproveOpen] = useState(false);
    const [approving, setApproving] = useState(false);
    const [approveError, setApproveError] = useState('');

    useEffect(() => {
        let cancelled = false;

        Promise.all([
            transportersService.getPortById(
                id,
                portCoverageId
            ),
            transportersService.getById(id),
        ])
            .then(([portData, transporter]) => {
                if (!cancelled) {
                    setLoaded({
                        key: requestKey,
                        port: portData,
                        transporterName:
                            transporter?.name ?? '',
                        error: '',
                    });
                }
            })
            .catch((err) => {
                if (!cancelled) {
                    setLoaded({
                        key: requestKey,
                        port: null,
                        transporterName: '',
                        error: extractApiErrorMessage(err),
                    });
                }
            });

        return () => {
            cancelled = true;
        };
    }, [id, portCoverageId, requestKey]);

    useEffect(() => {
        if (!canViewCustomers) return undefined;

        let cancelled = false;

        loadAllCustomers()
            .then((items) => {
                if (!cancelled) {
                    setCustomers({
                        items,
                        error: '',
                    });
                }
            })
            .catch((err) => {
                if (!cancelled) {
                    setCustomers({
                        items: [],
                        error: `Could not load customers: ${extractApiErrorMessage(err)}`,
                    });
                }
            });

        return () => {
            cancelled = true;
        };
    }, [canViewCustomers]);

    const reload = () =>
        setReloadToken((t) => t + 1);

    const customerNames = useMemo(() => {
        const map = new Map();

        customers.items.forEach((c) =>
            map.set(
                String(c.id).toLowerCase(),
                c.companyName
            )
        );

        return map;
    }, [customers.items]);

    const customerOptions = useMemo(
        () =>
            customers.items.map((c) => ({
                value: c.id,
                label: c.companyName || c.id,
            })),
        [customers.items]
    );

    const matrix = useMemo(
        () => buildRateMatrix(port?.laneRates ?? []),
        [port]
    );

    const customersError = canViewCustomers
        ? customers.error
        : 'You do not have permission to view customers, so the customer list is unavailable.';

    const getCustomerName = (customerId) =>
        customerNames.get(
            String(customerId).toLowerCase()
        ) ?? `${String(customerId).slice(0, 8)}…`;

    const confirmApprove = async () => {
        setApproving(true);
        setApproveError('');

        try {
            await transportersService.approvePortRates(
                port.id
            );

            setApproveOpen(false);
            reload();
        } catch (err) {
            setApproveError(
                extractApiErrorMessage(err)
            );
        } finally {
            setApproving(false);
        }
    };

    const backLink = (
        <Link
            to={`/transporters/${id}`}
            className="ils-dashboard-button ils-dashboard-button--secondary"
        >
            <ArrowLeft className="h-4 w-4" />

            Back to{' '}
            {loaded.transporterName || 'transporter'}
        </Link>
    );

    if (loading && !port) {
        return (
            <DashboardPage>
                <div
                    role="status"
                    className="flex items-center justify-center gap-3 py-16 text-sm text-brand-muted"
                >
                    <span
                        aria-hidden="true"
                        className="h-6 w-6 animate-spin border-2 border-brand-border border-t-brand-primary"
                    />

                    Loading port details...
                </div>
            </DashboardPage>
        );
    }

    if (!port) {
        return (
            <DashboardPage>
                <div>{backLink}</div>

                <div
                    role="alert"
                    className="border border-brand-danger-border bg-brand-danger-soft px-4 py-3 text-sm text-brand-danger"
                >
                    {loaded.error ||
                        'Port was not found.'}
                </div>
            </DashboardPage>
        );
    }

    const exceptions = port.clientExceptions ?? [];
    const now = new Date();

    return (
        <DashboardPage>
            {/* Back Navigation */}
            <div>{backLink}</div>

            {/* Port Header */}
            <header className="ils-dashboard-header">
                <div className="flex min-w-0 items-start gap-3">
                    <div
                        className="ils-management-heading-icon shrink-0"
                        aria-hidden="true"
                    >
                        <Anchor
                            size={21}
                            strokeWidth={2}
                        />
                    </div>

                    <div className="ils-management-heading-copy min-w-0">
                        <div className="flex flex-wrap items-center gap-3">
                            <h1 className="break-words">
                                {port.portName}
                            </h1>

                            <DashboardStatusBadge
                                tone={
                                    port.status === 'Approved'
                                        ? 'positive'
                                        : port.status === 'Rejected'
                                            ? 'negative'
                                            : 'neutral'
                                }
                            >
                                {port.status}
                            </DashboardStatusBadge>
                        </div>

                        <p>
                            {loaded.transporterName}
                            {' · Updated '}
                            {formatDate(port.updatedAtUtc)}
                        </p>
                    </div>
                </div>

                <div className="ils-dashboard-header-actions">
                    {canEdit && (
                        <DashboardButton
                            icon={Pencil}
                            onClick={() =>
                                setEditingPort(true)
                            }
                        >
                            Edit Port
                        </DashboardButton>
                    )}

                    {canApprove &&
                        port.status !== 'Approved' && (
                            <DashboardButton
                                variant="success"
                                icon={CheckCircle2}
                                onClick={() => {
                                    setApproveError('');
                                    setApproveOpen(true);
                                }}
                            >
                                Approve Rates
                            </DashboardButton>
                        )}
                </div>
            </header>

            {/* Port Information */}
            <section className="border border-brand-border bg-brand-surface">
                <div className="border-b border-brand-border px-5 py-4">
                    <h2 className="text-base font-semibold text-brand-primary">
                        Port Information
                    </h2>
                </div>

                <div className="grid grid-cols-1 gap-5 p-5 sm:grid-cols-2 xl:grid-cols-3">
                    <Condition
                        label="Free Hours"
                        value={port.freeHours}
                    />

                    <Condition
                        label="Delay / Hour"
                        value={formatEgp(
                            port.delayRatePerHour
                        )}
                    />

                    <Condition
                        label="Official Receipt"
                        value={
                            port.officialReceiptNotes ? (
                                <span className="ils-dashboard-status border-brand-warning-border bg-brand-warning-soft text-brand-warning">
                                    <AlertCircle size={14} aria-hidden="true" />
                                    لا تشمل إيصال رسمي (Excluded)
                                </span>
                            ) : (
                                <DashboardStatusBadge tone="positive">
                                    شاملة (Included)
                                </DashboardStatusBadge>
                            )
                        }
                    />
                </div>

                {port.generalNotes && (
                    <div className="border-t border-brand-border px-5 py-4">
                        <div className="text-xs font-semibold uppercase tracking-wide text-brand-muted">
                            Notes
                        </div>

                        <p className="mt-2 whitespace-pre-line break-words text-sm text-brand-text">
                            {port.generalNotes}
                        </p>
                    </div>
                )}
            </section>

            {/* Tabs */}
            <div
                role="group"
                aria-label="Port details sections"
                className="ils-dashboard-tabs flex gap-1 overflow-x-auto"
            >
                {[
                    {
                        key: 'rates',
                        label: `Rate Matrix (${matrix.rows.length})`,
                    },
                    {
                        key: 'exceptions',
                        label: `Client Exceptions (${exceptions.length})`,
                    },
                ].map((tab) => (
                    <button
                        key={tab.key}
                        type="button"
                        aria-pressed={
                            activeTab === tab.key
                        }
                        onClick={() =>
                            setActiveTab(tab.key)
                        }
                        className={`ils-dashboard-tab shrink-0 whitespace-nowrap ${activeTab === tab.key
                            ? 'ils-dashboard-tab--active border-b-2 border-brand-primary font-semibold text-brand-primary'
                            : 'border-b-2 border-transparent text-brand-muted hover:text-brand-primary'
                            } px-5 py-3 text-sm transition`}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>

            {/* Rate Matrix */}
            {activeTab === 'rates' && (
                <DashboardTableSurface>
                    <div className="overflow-x-auto">
                        <table className="min-w-full divide-y divide-brand-border">
                            <thead className="bg-brand-surface-tint">
                                <tr>
                                    <th
                                        scope="col"
                                        className={`${thClass} text-left`}
                                    >
                                        Destination
                                    </th>

                                    {matrix.columns.map((c) => (
                                        <th
                                            key={c}
                                            scope="col"
                                            className={`${thClass} text-right`}
                                        >
                                            {c}
                                        </th>
                                    ))}

                                    <th
                                        scope="col"
                                        className={`${thClass} text-left`}
                                    >
                                        Notes
                                    </th>
                                </tr>
                            </thead>

                            <tbody className="divide-y divide-brand-surface-muted">
                                {matrix.rows.length === 0 && (
                                    <tr>
                                        <td
                                            colSpan={
                                                matrix.columns.length + 2
                                            }
                                            className="px-6 py-10 text-center text-sm text-brand-muted"
                                        >
                                            No rates yet.
                                        </td>
                                    </tr>
                                )}

                                {matrix.rows.map((row) => (
                                    <tr
                                        key={row.destination}
                                        className="transition hover:bg-brand-surface-tint"
                                    >
                                        <td className="whitespace-nowrap px-6 py-4 text-sm font-medium text-brand-text">
                                            {row.destination}
                                        </td>

                                        {matrix.columns.map((c) => (
                                            <td
                                                key={c}
                                                className="whitespace-nowrap px-6 py-4 text-right text-sm font-medium text-brand-text"
                                            >
                                                {row.prices[c] !== undefined ? (
                                                    formatEgp(
                                                        row.prices[c]
                                                    )
                                                ) : (
                                                    <span className="text-brand-muted">
                                                        —
                                                    </span>
                                                )}
                                            </td>
                                        ))}

                                        <td className="px-6 py-4 text-sm text-brand-muted">
                                            {row.notes || '—'}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </DashboardTableSurface>
            )}

            {/* Client Exceptions */}
            {activeTab === 'exceptions' && (
                <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                        <p className="text-sm text-brand-muted">
                            Customer-specific agreed prices
                            from {port.portName} that
                            override the matrix.
                        </p>

                        {canEdit && (
                            <DashboardButton
                                variant="primary"
                                icon={Plus}
                                onClick={() =>
                                    setExceptionModalOpen(true)
                                }
                            >
                                Add Exception
                            </DashboardButton>
                        )}
                    </div>

                    <DashboardTableSurface>
                        <div className="overflow-x-auto">
                            <table className="min-w-full divide-y divide-brand-border">
                                <thead className="bg-brand-surface-tint">
                                    <tr>
                                        {[
                                            'Customer',
                                            'Destination',
                                            'Equipment',
                                            'Price',
                                            'Validity',
                                            'Status',
                                            'Reason',
                                        ].map((h) => (
                                            <th
                                                key={h}
                                                scope="col"
                                                className={`${thClass} text-left`}
                                            >
                                                {h}
                                            </th>
                                        ))}
                                    </tr>
                                </thead>

                                <tbody className="divide-y divide-brand-surface-muted">
                                    {exceptions.length === 0 && (
                                        <tr>
                                            <td
                                                colSpan={7}
                                                className="px-6 py-10 text-center text-sm text-brand-muted"
                                            >
                                                No client exceptions for this port.
                                            </td>
                                        </tr>
                                    )}

                                    {exceptions.map((ex) => {
                                        const status =
                                            getExceptionStatus(
                                                ex,
                                                now
                                            );

                                        const dimmed =
                                            status === 'Expired' ||
                                            status === 'Inactive';

                                        return (
                                            <tr
                                                key={ex.id}
                                                className={`transition hover:bg-brand-surface-tint ${dimmed
                                                    ? 'opacity-70'
                                                    : ''
                                                    }`}
                                            >
                                                <td className="whitespace-nowrap px-6 py-4 text-sm font-medium text-brand-text">
                                                    {getCustomerName(
                                                        ex.customerId
                                                    )}
                                                </td>

                                                <td className="whitespace-nowrap px-6 py-4 text-sm text-brand-muted">
                                                    {ex.destination}
                                                </td>

                                                <td className="whitespace-nowrap px-6 py-4 text-sm text-brand-muted">
                                                    {ex.equipmentType}
                                                </td>

                                                <td className="whitespace-nowrap px-6 py-4 text-sm font-medium text-brand-text">
                                                    {formatEgp(
                                                        ex.agreedPrice
                                                    )}
                                                </td>

                                                <td className="whitespace-nowrap px-6 py-4 text-sm text-brand-muted">
                                                    {formatDate(
                                                        ex.validFromUtc
                                                    )}
                                                    {' → '}
                                                    {formatDate(
                                                        ex.validToUtc
                                                    )}
                                                </td>

                                                <td className="whitespace-nowrap px-6 py-4">
                                                    {status === 'Upcoming' ? (
                                                        <span className="ils-dashboard-status bg-brand-surface-blue text-brand-accent-text">
                                                            <Clock size={14} aria-hidden="true" />
                                                            {status}
                                                        </span>
                                                    ) : (
                                                        <DashboardStatusBadge
                                                            tone={
                                                                EXCEPTION_STATUS_STYLES[status] ??
                                                                'neutral'
                                                            }
                                                        >
                                                            {status}
                                                        </DashboardStatusBadge>
                                                    )}
                                                </td>

                                                <td className="px-6 py-4 text-sm text-brand-muted">
                                                    {ex.reason || '—'}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </DashboardTableSurface>
                </div>
            )}

            {/* Edit Port Modal */}
            {editingPort && (
                <PortCoverageFormModal
                    transporterId={id}
                    portCoverage={port}
                    onClose={() =>
                        setEditingPort(false)
                    }
                    onSaved={() => {
                        setEditingPort(false);
                        reload();
                    }}
                />
            )}

            {/* Client Exception Modal */}
            {exceptionModalOpen && (
                <ClientExceptionFormModal
                    transporterId={id}
                    portCoverageId={port.id}
                    portName={port.portName}
                    destinations={matrix.rows.map(
                        (r) => r.destination
                    )}
                    equipmentTypes={matrix.columns}
                    customerOptions={customerOptions}
                    customersError={customersError}
                    onClose={() =>
                        setExceptionModalOpen(false)
                    }
                    onSaved={() => {
                        setExceptionModalOpen(false);
                        reload();
                    }}
                />
            )}

            {/* Approve Rates Modal */}
            {approveOpen && (
                <ModalShell
                    title="Approve Rates"
                    onClose={() =>
                        setApproveOpen(false)
                    }
                    maxWidth="max-w-md"
                >
                    <div className="space-y-3 p-5">
                        <div className="flex gap-3">
                            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-brand-warning" />

                            <p className="text-sm text-brand-text">
                                Approve the conditions and{' '}
                                {(port.laneRates ?? []).length}{' '}
                                rate(s) for{' '}

                                <span className="font-semibold">
                                    {port.portName}
                                </span>

                                ? Editing the port later
                                will set it back to Draft.
                            </p>
                        </div>

                        {approveError && (
                            <div
                                role="alert"
                                className="border border-brand-danger-border bg-brand-danger-soft px-3 py-2 text-sm text-brand-danger"
                            >
                                {approveError}
                            </div>
                        )}
                    </div>

                    <div className="flex flex-wrap justify-end gap-2 border-t border-brand-border px-5 py-4">
                        <DashboardButton
                            onClick={() =>
                                setApproveOpen(false)
                            }
                        >
                            Cancel
                        </DashboardButton>

                        <DashboardButton
                            variant="success"
                            disabled={approving}
                            onClick={confirmApprove}
                        >
                            {approving ? 'Approving...' : 'Approve'}
                        </DashboardButton>
                    </div>
                </ModalShell>
            )}
        </DashboardPage>
    );
}
