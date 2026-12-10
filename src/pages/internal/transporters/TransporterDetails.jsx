
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
    Anchor,
    ArrowLeft,
    ChevronRight,
    Mail,
    Pencil,
    Phone,
    Plus,
    User,
    Handshake,
    AlertCircle,
} from 'lucide-react';

import {
    DashboardPage,
    DashboardButton,
    DashboardStatusBadge,
} from '../../../components/dashboard/DashboardUI';

import { useAuth } from '../../../auth/AuthContext';

import transportersService, {
    TRANSPORTER_PERMISSIONS,
    formatDate,
    formatEgp,
    hasPermission,
} from '../../../services/transportersService';

import { extractApiErrorMessage } from '../../../utils/errorUtils';

import PortCoverageFormModal from './components/PortCoverageFormModal';
import TransporterFormModal from './components/TransporterFormModal';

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

export default function TransporterDetails() {
    const { id } = useParams();
    const navigate = useNavigate();
    const { user } = useAuth();

    const canEdit = hasPermission(
        user,
        TRANSPORTER_PERMISSIONS.edit
    );

    const [reloadToken, setReloadToken] = useState(0);

    const requestKey = `${id}|${reloadToken}`;

    const [loaded, setLoaded] = useState({
        key: null,
        data: null,
        error: '',
    });

    const loading = loaded.key !== requestKey;
    const transporter = loaded.data;

    const [editingTransporter, setEditingTransporter] =
        useState(false);

    const [addingPort, setAddingPort] = useState(false);

    useEffect(() => {
        let cancelled = false;

        transportersService
            .getById(id)
            .then((data) => {
                if (!cancelled) {
                    setLoaded({
                        key: requestKey,
                        data,
                        error: '',
                    });
                }
            })
            .catch((err) => {
                if (!cancelled) {
                    setLoaded({
                        key: requestKey,
                        data: null,
                        error: extractApiErrorMessage(err),
                    });
                }
            });

        return () => {
            cancelled = true;
        };
    }, [id, requestKey]);

    const reload = () =>
        setReloadToken((t) => t + 1);

    if (loading && !transporter) {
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
                    Loading transporter...
                </div>
            </DashboardPage>
        );
    }

    if (!transporter) {
        return (
            <DashboardPage>
                <DashboardButton
                    icon={ArrowLeft}
                    onClick={() =>
                        navigate('/transporters')
                    }
                >
                    Back to transporters
                </DashboardButton>

                <div
                    role="alert"
                    className="border border-brand-danger-border bg-brand-danger-soft px-4 py-3 text-sm text-brand-danger"
                >
                    {loaded.error ||
                        'Transporter was not found.'}
                </div>
            </DashboardPage>
        );
    }

    const ports = transporter.portCoverages ?? [];
    const exceptions = transporter.clientExceptions ?? [];

    return (
        <DashboardPage>
            {/* Back navigation */}
            <div>
                <DashboardButton
                    icon={ArrowLeft}
                    onClick={() =>
                        navigate('/transporters')
                    }
                >
                    Back to transporters
                </DashboardButton>
            </div>

            {/* Transporter header */}
            <header className="ils-dashboard-header">
                <div className="flex min-w-0 items-start gap-3">
                    <div
                        className="ils-management-heading-icon shrink-0"
                        aria-hidden="true"
                    >
                        <Handshake
                            size={21}
                            strokeWidth={2}
                        />
                    </div>

                    <div className="ils-management-heading-copy min-w-0">
                        <div className="flex flex-wrap items-center gap-3">
                            <h1 className="break-words">
                                {transporter.name}
                            </h1>

                            <DashboardStatusBadge
                                tone={
                                    transporter.isActive
                                        ? 'positive'
                                        : 'negative'
                                }
                            >
                                {transporter.isActive
                                    ? 'Active'
                                    : 'Inactive'}
                            </DashboardStatusBadge>
                        </div>

                        <p>
                            Manage transporter information
                            and port coverage.
                        </p>
                    </div>
                </div>

                {canEdit && (
                    <div className="ils-dashboard-header-actions">
                        <DashboardButton
                            icon={Pencil}
                            onClick={() =>
                                setEditingTransporter(true)
                            }
                        >
                            Edit Transporter
                        </DashboardButton>
                    </div>
                )}
            </header>

            {/* Contact information */}
            <section className="border border-brand-border bg-brand-surface">
                <div className="border-b border-brand-border px-5 py-4">
                    <h2 className="text-base font-semibold text-brand-primary">
                        Contact Information
                    </h2>
                </div>

                <div className="grid grid-cols-1 gap-5 p-5 sm:grid-cols-2 xl:grid-cols-3">
                    <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center bg-brand-surface-tint text-brand-primary">
                            <User className="h-5 w-5" />
                        </div>

                        <Condition
                            label="Contact Person"
                            value={
                                transporter.contactPerson ||
                                '—'
                            }
                        />
                    </div>

                    <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center bg-brand-surface-tint text-brand-primary">
                            <Phone className="h-5 w-5" />
                        </div>

                        <Condition
                            label="Phone"
                            value={transporter.phone || '—'}
                        />
                    </div>

                    <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center bg-brand-surface-tint text-brand-primary">
                            <Mail className="h-5 w-5" />
                        </div>

                        <Condition
                            label="Email"
                            value={transporter.email || '—'}
                        />
                    </div>
                </div>
            </section>

            {/* Ports section heading */}
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h2 className="text-lg font-semibold text-brand-primary">
                        Ports ({ports.length})
                    </h2>

                    <p className="mt-1 text-sm text-brand-muted">
                        Open a port to see its rate matrix
                        and client exceptions.
                    </p>
                </div>

                {canEdit && (
                    <DashboardButton
                        variant="primary"
                        icon={Plus}
                        onClick={() =>
                            setAddingPort(true)
                        }
                    >
                        Add Port
                    </DashboardButton>
                )}
            </div>

            {/* Empty state */}
            {ports.length === 0 && (
                <div className="flex flex-col items-center gap-3 border border-dashed border-brand-border bg-brand-surface py-12 text-center">
                    <Anchor className="h-8 w-8 text-brand-muted" />

                    <p className="text-sm text-brand-muted">
                        No ports yet.
                    </p>
                </div>
            )}

            {/* Port cards */}
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
                {ports.map((port) => {
                    const portPath =
                        `/transporters/${transporter.id}/ports/${port.id}`;

                    const lanes = port.laneRates ?? [];

                    const destinations = new Set(
                        lanes.map((l) =>
                            l.destination
                                .trim()
                                .toLowerCase()
                        )
                    ).size;

                    const exceptionCount =
                        exceptions.filter(
                            (e) =>
                                e.portCoverageId === port.id
                        ).length;

                    return (
                        <div
                            key={port.id}
                            className="flex min-w-0 flex-col border border-brand-border border-t-2 border-t-brand-accent bg-brand-surface transition hover:border-brand-accent"
                        >
                            {/* Port card header */}
                            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-brand-border px-5 py-4">
                                <div className="flex min-w-0 items-center gap-3">
                                    <div className="flex h-10 w-10 shrink-0 items-center justify-center bg-brand-surface-tint text-brand-primary">
                                        <Anchor className="h-5 w-5" />
                                    </div>

                                    <div className="min-w-0">
                                        <Link
                                            to={portPath}
                                            className="break-words text-sm font-semibold text-brand-primary hover:underline"
                                        >
                                            {port.portName}
                                        </Link>

                                        <div className="mt-1 text-xs text-brand-muted">
                                            Updated{' '}
                                            {formatDate(
                                                port.updatedAtUtc
                                            )}
                                        </div>
                                    </div>
                                </div>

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

                            {/* Port card information */}
                            <div className="grid flex-1 grid-cols-2 gap-x-4 gap-y-5 px-5 py-5">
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
                                                Excluded
                                            </span>
                                        ) : (
                                            <DashboardStatusBadge tone="positive">
                                                Included
                                            </DashboardStatusBadge>
                                        )
                                    }
                                />

                                <Condition
                                    label="Coverage"
                                    value={`${destinations} destination(s) · ${exceptionCount} exception(s)`}
                                />
                            </div>

                            {/* Port card footer */}
                            <Link
                                to={portPath}
                                className="flex items-center justify-end gap-2 border-t border-brand-border px-5 py-3 text-sm font-semibold text-brand-primary transition hover:bg-brand-surface-tint"
                            >
                                Open port

                                <ChevronRight className="h-4 w-4" />
                            </Link>
                        </div>
                    );
                })}
            </div>

            {/* Edit Transporter Modal */}
            {editingTransporter && (
                <TransporterFormModal
                    transporter={transporter}
                    onClose={() =>
                        setEditingTransporter(false)
                    }
                    onSaved={() => {
                        setEditingTransporter(false);
                        reload();
                    }}
                />
            )}

            {/* Add Port Modal */}
            {addingPort && (
                <PortCoverageFormModal
                    transporterId={transporter.id}
                    portCoverage={null}
                    existingPortNames={ports.map(
                        (p) => p.portName
                    )}
                    onClose={() => setAddingPort(false)}
                    onSaved={() => {
                        setAddingPort(false);
                        reload();
                    }}
                />
            )}
        </DashboardPage>
    );
}
