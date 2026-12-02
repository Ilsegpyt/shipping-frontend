
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
    Plus,
    RefreshCw,
    Ellipsis,
    ChevronLeft,
    ChevronRight,
} from 'lucide-react';

import {
    DashboardPage,
    DashboardPageHeader,
    DashboardButton,
    DashboardToolbar,
    DashboardSearchField,
    DashboardTableSurface,
    DashboardStatusBadge,
    DashboardActionMenu,
    DashboardActionItem,
} from '../../../components/dashboard/DashboardUI';

import { TableSkeletonRows } from '../../../components/common/TableSkeleton';
import { useAuth } from '../../../auth/AuthContext';

import transportersService, {
    TRANSPORTER_PERMISSIONS,
    hasPermission,
} from '../../../services/transportersService';

import { extractApiErrorMessage } from '../../../utils/errorUtils';
import TransporterFormModal from './components/TransporterFormModal';

const PAGE_SIZE = 20;

export default function Transporters() {
    const navigate = useNavigate();
    const { user } = useAuth();

    const canCreate = hasPermission(
        user,
        TRANSPORTER_PERMISSIONS.create
    );

    const canEdit = hasPermission(
        user,
        TRANSPORTER_PERMISSIONS.edit
    );

    const [searchInput, setSearchInput] = useState('');
    const [search, setSearch] = useState('');
    const [pageNumber, setPageNumber] = useState(1);
    const [reloadToken, setReloadToken] = useState(0);

    const [openMenuId, setOpenMenuId] = useState(null);

    const requestKey = `${pageNumber}|${search}|${reloadToken}`;

    const [loaded, setLoaded] = useState({
        key: null,
        data: null,
        error: '',
    });

    const loading = loaded.key !== requestKey;

    // null = closed, {} = create, transporter = edit
    const [modalTransporter, setModalTransporter] =
        useState(null);

    useEffect(() => {
        const timer = setTimeout(() => {
            setSearch(searchInput);
            setPageNumber(1);
        }, 350);

        return () => clearTimeout(timer);
    }, [searchInput]);

    useEffect(() => {
        let cancelled = false;

        transportersService
            .getAll({
                pageNumber,
                pageSize: PAGE_SIZE,
                search,
            })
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
    }, [pageNumber, search, requestKey]);

    useEffect(() => {
        if (openMenuId === null) return;

        const handleOutsideClick = (event) => {
            if (
                event.target instanceof Element &&
                !event.target.closest(
                    '[data-transporter-action-trigger], .ils-dashboard-action-menu'
                )
            ) {
                setOpenMenuId(null);
            }
        };

        const handleEscape = (event) => {
            if (event.key === 'Escape') {
                setOpenMenuId(null);

                document
                    .getElementById(
                        `dashboard-transporter-actions-${openMenuId}`
                    )
                    ?.focus();
            }
        };

        document.addEventListener(
            'pointerdown',
            handleOutsideClick
        );

        document.addEventListener(
            'keydown',
            handleEscape
        );

        return () => {
            document.removeEventListener(
                'pointerdown',
                handleOutsideClick
            );

            document.removeEventListener(
                'keydown',
                handleEscape
            );
        };
    }, [openMenuId]);

    const reload = () => {
        setReloadToken((t) => t + 1);
    };

    const items = loaded.data?.items ?? [];
    const totalCount = loaded.data?.totalCount ?? 0;
    const totalPages = loaded.data?.totalPages ?? 1;

    const from =
        totalCount === 0
            ? 0
            : (pageNumber - 1) * PAGE_SIZE + 1;

    const to = Math.min(
        pageNumber * PAGE_SIZE,
        totalCount
    );

    return (
        <DashboardPage>
            <DashboardPageHeader
                title="Transporters"
                description="Manage transporters, port conditions, lane rates and client exceptions."
                eyebrow="Management"
                actions={
                    canCreate && (
                        <DashboardButton
                            variant="primary"
                            icon={Plus}
                            onClick={() =>
                                setModalTransporter({})
                            }
                        >
                            Add Transporter
                        </DashboardButton>
                    )
                }
            />

            <DashboardToolbar
                actions={
                    <DashboardButton onClick={reload}>
                        <RefreshCw
                            className={`h-4 w-4 ${
                                loading
                                    ? 'animate-spin'
                                    : ''
                            }`}
                        />
                        Refresh
                    </DashboardButton>
                }
            >
                <DashboardSearchField
                    title="Search transporters"
                    placeholder="Search name / contact / phone / email..."
                    value={searchInput}
                    onChange={(e) =>
                        setSearchInput(e.target.value)
                    }
                />
            </DashboardToolbar>

            {loaded.error && !loading && (
                <div
                    role="alert"
                    className="border border-brand-danger-border bg-brand-danger-soft px-4 py-3 text-sm text-brand-danger"
                >
                    {loaded.error}
                </div>
            )}

            <DashboardTableSurface>
                <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-brand-border">
                        <thead className="bg-brand-surface-tint">
                            <tr>
                                {[
                                    'Name',
                                    'Contact Person',
                                    'Phone',
                                    'Email',
                                    'Status',
                                    'Actions',
                                ].map((h) => (
                                    <th
                                        key={h}
                                        scope="col"
                                        className={`px-6 py-3 text-xs font-semibold uppercase tracking-wider text-brand-muted ${
                                            h === 'Actions'
                                                ? 'text-right'
                                                : 'text-left'
                                        }`}
                                    >
                                        {h}
                                    </th>
                                ))}
                            </tr>
                        </thead>

                        <tbody className="divide-y divide-brand-surface-muted">
                            {loading &&
                                items.length === 0 && (
                                    <TableSkeletonRows
                                        columns={6}
                                        label="Loading transporters..."
                                    />
                                )}

                            {!loading &&
                                items.length === 0 && (
                                    <tr>
                                        <td
                                            colSpan={6}
                                            className="px-6 py-10 text-center text-sm text-brand-muted"
                                        >
                                            No transporters found.
                                        </td>
                                    </tr>
                                )}

                            {items.map((t) => (
                                <tr
                                    key={t.id}
                                    className="transition hover:bg-brand-surface-tint"
                                >
                                    <td className="whitespace-nowrap px-6 py-4 text-sm font-medium">
                                        <Link
                                            to={`/transporters/${t.id}`}
                                            className="text-brand-primary hover:text-brand-primary-hover hover:underline"
                                        >
                                            {t.name}
                                        </Link>
                                    </td>

                                    <td className="whitespace-nowrap px-6 py-4 text-sm text-brand-muted">
                                        {t.contactPerson || '—'}
                                    </td>

                                    <td className="whitespace-nowrap px-6 py-4 text-sm text-brand-muted">
                                        {t.phone || '—'}
                                    </td>

                                    <td className="whitespace-nowrap px-6 py-4 text-sm text-brand-muted">
                                        {t.email || '—'}
                                    </td>

                                    <td className="whitespace-nowrap px-6 py-4">
                                        <DashboardStatusBadge
                                            tone={
                                                t.isActive
                                                    ? 'positive'
                                                    : 'negative'
                                            }
                                        >
                                            {t.isActive
                                                ? 'Active'
                                                : 'Inactive'}
                                        </DashboardStatusBadge>
                                    </td>

                                    <td className="relative whitespace-nowrap px-6 py-4 text-right">
                                        <button
                                            type="button"
                                            id={`dashboard-transporter-actions-${t.id}`}
                                            data-transporter-action-trigger
                                            aria-label={`Actions for ${t.name}`}
                                            aria-haspopup="menu"
                                            aria-expanded={
                                                openMenuId === t.id
                                            }
                                            onClick={() =>
                                                setOpenMenuId(
                                                    (currentId) =>
                                                        currentId === t.id
                                                            ? null
                                                            : t.id
                                                )
                                            }
                                            className="ils-dashboard-action-trigger"
                                        >
                                            <Ellipsis className="h-5 w-5" />
                                        </button>

                                        {openMenuId === t.id && (
                                            <DashboardActionMenu
                                                anchorId={`dashboard-transporter-actions-${t.id}`}
                                                width={176}
                                            >
                                                <DashboardActionItem
                                                    action="view"
                                                    onClick={() => {
                                                        setOpenMenuId(null);

                                                        navigate(
                                                            `/transporters/${t.id}`
                                                        );
                                                    }}
                                                />

                                                {canEdit && (
                                                    <DashboardActionItem
                                                        action="edit"
                                                        onClick={() => {
                                                            setOpenMenuId(null);
                                                            setModalTransporter(t);
                                                        }}
                                                    />
                                                )}
                                            </DashboardActionMenu>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-brand-border px-6 py-4">
                    <p className="text-sm text-brand-muted">
                        Showing{' '}
                        <span className="font-medium text-brand-text">
                            {from}–{to}
                        </span>{' '}
                        of{' '}
                        <span className="font-medium text-brand-text">
                            {totalCount}
                        </span>
                    </p>

                    <div className="flex flex-wrap items-center gap-2">
                        <DashboardButton
                            disabled={
                                pageNumber <= 1 || loading
                            }
                            onClick={() =>
                                setPageNumber((p) => p - 1)
                            }
                        >
                            <ChevronLeft className="h-4 w-4" />
                            Previous
                        </DashboardButton>

                        <span className="px-2 text-sm text-brand-muted">
                            Page {pageNumber} of{' '}
                            {Math.max(totalPages, 1)}
                        </span>

                        <DashboardButton
                            disabled={
                                pageNumber >= totalPages ||
                                loading
                            }
                            onClick={() =>
                                setPageNumber((p) => p + 1)
                            }
                        >
                            Next
                            <ChevronRight className="h-4 w-4" />
                        </DashboardButton>
                    </div>
                </div>
            </DashboardTableSurface>

            {modalTransporter && (
                <TransporterFormModal
                    transporter={
                        modalTransporter.id
                            ? modalTransporter
                            : null
                    }
                    onClose={() =>
                        setModalTransporter(null)
                    }
                    onSaved={() => {
                        setModalTransporter(null);
                        reload();
                    }}
                />
            )}
        </DashboardPage>
    );
}
