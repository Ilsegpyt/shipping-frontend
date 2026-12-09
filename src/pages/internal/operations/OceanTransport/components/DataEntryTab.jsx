import { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import {
  Plus,
  RefreshCw,
} from 'lucide-react';
import FclTab from './FclTab';
import CustomsSuggestionsTab from './CustomsSuggestionsTab';
import { COLS, PAIR_MERGE_COLS } from '../constants';
import { mapBackendOperationsToFrontend } from '../operationsAdapter';
import { getCustomsSuggestionsCount, getFclFilterOptions } from '../../../../../services/operationsService';
import { isEgyptianPort } from '../../../../../utils/ports';
import { fclRulesJson, newFclRule } from '../fclRules';
import { useAuth } from '../../../../../auth/AuthContext';
import { SOURCE_COL } from './dataEntry/sourceColumn';
import { parseUtcDate } from './dataEntry/dateTimeUtils';
import PairMergePromptModal from './dataEntry/PairMergePromptModal';
import UpdatesModal from './dataEntry/UpdatesModal';
import ReopenOperationModal from './dataEntry/ReopenOperationModal';
import DeleteOperationModal from './dataEntry/DeleteOperationModal';
import SaveConflictModal from './dataEntry/SaveConflictModal';
import ContainerCountModal from './dataEntry/ContainerCountModal';
import StatusHistoryDrawer from './dataEntry/StatusHistoryDrawer';
import InactiveDetailsDrawer from './dataEntry/InactiveDetailsDrawer';
import DeliveredDetailsDrawer from './dataEntry/DeliveredDetailsDrawer';
import ActiveDetailsDrawer from './dataEntry/ActiveDetailsDrawer';
import InternalToast from './dataEntry/InternalToast';
import InactiveOperationsView from './dataEntry/InactiveOperationsView';
import DeliveredOperationsView from './dataEntry/DeliveredOperationsView';
import LookupDatalists from './dataEntry/LookupDatalists';
import DirectionTabsBar from './dataEntry/DirectionTabsBar';
import FiltersToolbar from './dataEntry/FiltersToolbar';
import NewOperationForm from './dataEntry/NewOperationForm';
import useShipmentEditLock, { createShipmentEditLockActions } from './dataEntry/hooks/useShipmentEditLock';
import useExportEmail, { createExportEmailActions } from './dataEntry/hooks/useExportEmail';
import usePairMerge, { createPairMergeActions } from './dataEntry/hooks/usePairMerge';
import useContainerUpdates, { createContainerUpdateActions } from './dataEntry/hooks/useContainerUpdates';
import useReopenDelete from './dataEntry/hooks/useReopenDelete';
import useArchiveDetails from './dataEntry/hooks/useArchiveDetails';
import useStatusHistory from './dataEntry/hooks/useStatusHistory';
import useServerPaging from './dataEntry/hooks/useServerPaging';
import { buildCustomerOptions, buildShippingLineOptions, buildShippingLineFilterOptions, buildPortOptions, buildPortTerminalOptions, buildDestinationOptions, buildTransporterOptions } from './dataEntry/lib/lookupOptions';
import { isShipmentMatch, groupShipments, collectUniqueCreators, collectUniqueInactiveAuthors, filterShipments, countPagePairedDeduction } from './dataEntry/lib/shipmentList';
import ActiveShipmentsTable from './dataEntry/ActiveShipmentsTable';

export default function DataEntryTab({
  entry = { Import: [], Export: [] },
  lookups = {},
  isLoading = false,
  currentDir = 'Import',
  onChangeDir,
  onCreateOperation,
  onUpdateCell: onUpdateCellProp,
  onToggleStatus,
  onSaveShipment,
  onRestoreShipment,
  onReopenOperation,
  onExportExcel,
  onSwitchToDashboard,
  onEmailIt,
  onToggleLang,
  onDeleteOperation,
  deletedOperations = [],
  onRefreshDeleted,
  counts = {},
  deliveredOperations = [],
  isLoadingDelivered = false,
  onRefreshDelivered,
  showToast,
  lang = 'en',
  isExternalModalOpen = false,
  fclMatches = [],
  fclApprovedList = [],
  onApproveMatch,
  onUnapproveMatch,
  fclRecommendedCount = 0,
  enrichedData = [],
  isLoadingFcl = false,
  onRefreshFcl,
}) {
  const [formOpen, setFormOpen] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filters, setFilters] = useState({
    client: '',
    line: '',
    port: '',
    transporter: '',
    containerType: '',
    destination: '',
    clearanceType: '',
    missingDocs: '',
    createdBy: '',
    customs: '',
    status: '',
    direction: '',
    dateType: 'created',
    dateFrom: '',
    dateTo: '',
    rulesJson: '',
    sortBy: '',
    sortDirection: 'asc',
  });
  // Active Import / Export toolbar rules ({ k, v, join }); synced into filters.rulesJson after a short pause.
  const [ruleRows, setRuleRows] = useState(() => [newFclRule()]);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const [inactivePageSize, setInactivePageSize] = useState(20);

  // Server-Side Pagination & Search state
  const [serverPageRows, setServerPageRows] = useState([]);
  const [serverPageOperations, setServerPageOperations] = useState([]);
  const [serverTotalCount, setServerTotalCount] = useState(0);
  const [serverTotalContainers, setServerTotalContainers] = useState(0);
  const [serverTotalPages, setServerTotalPages] = useState(1);
  const [isPageLoading, setIsPageLoading] = useState(false);
  const {
    isEmailLoading,
    isExportExcelLoading,
    setIsEmailLoading,
    setIsExportExcelLoading,
  } = useExportEmail();

  const isServerSide = currentDir === 'Import' || currentDir === 'Export' || currentDir === 'Delivered' || currentDir === 'Deleted';

  const onUpdateCell = (dir, rowId, colKey, val) => {
    const isSyncCol = PAIR_MERGE_COLS.includes(colKey) || ['carId', 'driverId', 'truckerId', 'transporterId'].includes(colKey);

    if (isServerSide) {
      setServerPageRows((prev) => {
        const target = prev.find((r) => r._rowId === rowId || r._containerId === rowId);
        const pairId = target?._pairId;

        return prev.map((r) => {
          if (r._rowId === rowId || r._containerId === rowId) {
            return { ...r, [colKey]: val };
          }
          if (pairId && r._pairId === pairId && isSyncCol) {
            return { ...r, [colKey]: val };
          }
          return r;
        });
      });
    }

    if (onUpdateCellProp) {
      onUpdateCellProp(dir, rowId, colKey, val);
      if (isSyncCol) {
        const currentList = isServerSide ? serverPageRows : (dir === 'Export' ? activeExportRows : activeImportRows);
        const target = currentList.find((r) => r._rowId === rowId || r._containerId === rowId);
        if (target?._pairId) {
          const partner = currentList.find(
            (r) => r._pairId === target._pairId && r._rowId !== rowId && r._containerId !== rowId
          );
          if (partner) {
            onUpdateCellProp(dir, partner._rowId, colKey, val);
          }
        }
      }
    }
  };

  const {
    clearTabPagesCache,
    debouncedSearchTerm,
    fetchServerPage,
    serializeFilters,
    tabPagesCacheRef,
  } = useServerPaging({
    currentDir,
    filters,
    inactivePageSize,
    isServerSide,
    page,
    pageSize,
    searchTerm,
    serverPageRows,
    setIsPageLoading,
    setServerPageOperations,
    setServerPageRows,
    setServerTotalContainers,
    setServerTotalCount,
    setServerTotalPages,
  });

  // Selected Operations state for checkbox column
  const [selectedOps, setSelectedOps] = useState(new Set());

  // Memoized Lookup options for SearchableSelect (ultra-fast search across 14,000+ items)
  const customerOptions = useMemo(() => buildCustomerOptions(lookups.customers), [lookups.customers]);

  const shippingLineOptions = useMemo(() => buildShippingLineOptions(lookups.shippingLines), [lookups.shippingLines]);

  const shippingLineFilterOptions = useMemo(() => buildShippingLineFilterOptions(lookups.shippingLines), [lookups.shippingLines]);

  const portOptions = useMemo(() => buildPortOptions(lookups.ports), [lookups.ports]);

  // Import POD and Export POL are Egyptian ports only (same priority order). Export POD / POW and the
  // port filter keep the full world list in portOptions.
  const egyptianPortOptions = useMemo(() => portOptions.filter((o) => isEgyptianPort(o.item)), [portOptions]);

  const portTerminalOptions = useMemo(() => buildPortTerminalOptions(lookups.portTerminals), [lookups.portTerminals]);

  const getTerminalsForPort = useCallback(
    (portId) => {
      if (!portId) return [];
      return portTerminalOptions.filter((t) => t.portId === portId);
    },
    [portTerminalOptions]
  );

  const destinationOptions = useMemo(() => buildDestinationOptions(lookups.destinations), [lookups.destinations]);

  const transporterOptions = useMemo(() => buildTransporterOptions(lookups.transporters), [lookups.transporters]);

  // Shipment Edit Mode State
  const [editingShipments, setEditingShipments] = useState({});
  const [savingShipments, setSavingShipments] = useState({});
  const [shipmentSnapshots, setShipmentSnapshots] = useState({});
  const [shipmentErrors, setShipmentErrors] = useState({});
  const [statusMenuOpenRef, setStatusMenuOpenRef] = useState(null);

  const [internalToast, setInternalToast] = useState(null);
  const internalToastTimeoutRef = useRef(null);

  const notify = (msg, type = 'info', options = {}) => {
    if (showToast) {
      showToast(msg, type, options);
    } else {
      const duration = typeof options === 'number' ? options : (options?.duration || 10000);
      if (internalToastTimeoutRef.current) clearTimeout(internalToastTimeoutRef.current);
      setInternalToast({
        message: String(msg),
        type,
        title: typeof options === 'object' ? options?.title : null,
      });
      internalToastTimeoutRef.current = setTimeout(() => {
        setInternalToast(null);
      }, duration);
    }
  };

  // Soft Concurrency & Lock Management Refs & State
  const {
    availableDrafts,
    checkingLock,
    conflictModal,
    editingShipmentOpIdsRef,
    isRetryingSave,
    openingEdit,
    setAvailableDrafts,
    setCheckingLock,
    setConflictModal,
    setIsRetryingSave,
    setOpeningEdit,
  } = useShipmentEditLock({
    editingShipments,
  });


  // Toggleable Merge state for canUnmerge columns (defaults to unmerged per container by default)
  const [mergedCols, setMergedCols] = useState({});

  // Auto-focus and scroll to edited or created row after save/refresh
  const pendingScrollRef = useRef(null);
  const [highlightedShipRef, setHighlightedShipRef] = useState(null);


  const { user } = useAuth();
  const currentUserName = user?.name || user?.userName || user?.email?.split('@')[0] || 'User';
  const canReopen = Boolean(
    user?.isSuperAdmin ||
    user?.role === 'SuperAdmin' ||
    user?.permissions?.includes('operations.reopen')
  );
  const canDelete = Boolean(
    user?.isSuperAdmin ||
    user?.role === 'SuperAdmin' ||
    user?.permissions?.includes('operations.delete')
  );
  const canCreate = Boolean(
    user?.isSuperAdmin ||
    user?.role === 'SuperAdmin' ||
    user?.permissions?.includes('operations.create')
  );
  // Customs Suggestions tab: Super Admin + Customs Clearance Manager + Supervisor/Executive Maritime Transportation.
  const canViewCustomsSuggestions = Boolean(
    user?.isSuperAdmin ||
    user?.role === 'SuperAdmin' ||
    user?.roleName === 'Super Admin' ||
    user?.roleName === 'Customs Clearance Manager' ||
    user?.roleName === 'Supervisor Maritime Transportation' ||
    user?.roleName === 'Ocean Operations Manager' ||
    user?.roleName === 'Executive Maritime Transportation' ||
    user?.roleName === 'Ocean Operations Specialist' ||
    user?.role === 'Executive Maritime Transportation'
  );

  // FCL "Customs Suggestions" tab badge (pending Ocean Import shipments from Customs Clearance).
  const [customsSuggestionsCount, setCustomsSuggestionsCount] = useState(0);
  useEffect(() => {
    if (!canViewCustomsSuggestions) {
      setCustomsSuggestionsCount(0);
      return undefined;
    }
    let cancelled = false;
    getCustomsSuggestionsCount()
      .then((n) => { if (!cancelled) setCustomsSuggestionsCount(Number(n) || 0); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [canViewCustomsSuggestions]);
  const handleCustomsOperationCreated = useCallback(() => {
    clearTabPagesCache();
    if (onRefreshDeleted) onRefreshDeleted();
  }, [clearTabPagesCache, onRefreshDeleted]);
  const isFclSideTab = currentDir === 'FCL' || (canViewCustomsSuggestions && currentDir === 'CustomsSuggestions');
  const isExecutiveMaritime = Boolean(
    user?.roleName === 'Executive Maritime Transportation' ||
    user?.roleName === 'Ocean Operations Specialist' ||
    user?.role === 'Executive Maritime Transportation'
  );
  const canExportExcel = Boolean(
    user?.isSuperAdmin ||
    user?.role === 'SuperAdmin' ||
    user?.permissions?.includes('reports.download') ||
    isExecutiveMaritime
  );
  const isOceanManager =
    user?.roleName === 'Supervisor Maritime Transportation' ||
    user?.roleName === 'Ocean Operations Manager' ||
    user?.permissions?.includes('operations.reopen');
  const canTakeOver = Boolean(
    user?.isSuperAdmin ||
    user?.role === 'SuperAdmin' ||
    user?.roleName === 'Super Admin' ||
    user?.roleName === 'Supervisor Maritime Transportation' ||
    user?.roleName === 'Ocean Operations Manager' ||
    user?.permissions?.includes('operations.reopen')
  );
  const canViewDashboard = Boolean(
    user?.isSuperAdmin ||
    user?.role === 'SuperAdmin' ||
    user?.roleName === 'Super Admin' ||
    isOceanManager ||
    user?.permissions?.includes('reports.view')
  );

  // Delete Modal State
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isSubmittingDelete, setIsSubmittingDelete] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const {
    handleOpenDeletedDetails,
    handleOpenDeliveredDetails,
    isLoadingDeletedDetail,
    isLoadingDeliveredDetail,
    setViewDeletedDetailOp,
    setViewDeliveredDetailOp,
    viewDeletedDetailOp,
    viewDeliveredDetailOp,
  } = useArchiveDetails();

  const {
    handleConfirmDelete,
    handleConfirmReopen,
    handleStatusToggle,
    isSubmittingReopen,
    openDeleteModal,
    openReopenModal,
    openReopenModalForOp,
    reopenError,
    reopenModalOpen,
    reopenReason,
    reopenTarget,
    setReopenModalOpen,
    setReopenReason,
  } = useReopenDelete({
    clearTabPagesCache,
    currentDir,
    debouncedSearchTerm,
    deleteTarget,
    fetchServerPage,
    filters,
    isServerSide,
    lang,
    onDeleteOperation,
    onRefreshDelivered,
    onReopenOperation,
    onToggleStatus,
    page,
    searchTerm,
    setDeleteError,
    setDeleteModalOpen,
    setDeleteTarget,
    setIsSubmittingDelete,
    setServerPageRows,
    setServerTotalCount,
    setStatusMenuOpenRef,
  });

  const {
    activeDetailDrawer,
    activeUpdateRow,
    closeActiveDetailDrawer,
    drawerCntrBtnRefs,
    drawerCopied,
    drawerCopyTimerRef,
    drawerFocusTarget,
    drawerUpdateInputRef,
    drawerUpdateText,
    drawerUpdatesSectionRef,
    isSubmittingDrawerUpdate,
    isSubmittingUpdate,
    newUpdateText,
    setActiveDetailDrawer,
    setActiveUpdateRow,
    setDrawerCopied,
    setDrawerUpdateText,
    setIsSubmittingDrawerUpdate,
    setIsSubmittingUpdate,
    setNewUpdateText,
    setUpdatesModalOpen,
    updatesModalOpen,
  } = useContainerUpdates();

  const {
    isLoadingStatusHistory,
    openStatusHistoryForOp,
    openStatusHistoryModal,
    setStatusHistoryOpen,
    statusHistoryList,
    statusHistoryOpen,
    statusHistoryTarget,
  } = useStatusHistory({
    activeDetailDrawer,
    closeActiveDetailDrawer,
    currentDir,
    currentUserName,
    isExternalModalOpen,
    lang,
    user,
  });
  const handleTabClick = (tabKey) => {
    setPage(1);
    if (currentDir !== tabKey) {
      setSearchTerm('');
      const nextDirection = (tabKey !== 'Delivered' && tabKey !== 'Deleted') ? '' : filters.direction;
      const nextDateType = tabKey === 'Deleted'
        ? (filters.dateType === 'created' ? 'inactive' : filters.dateType)
        : (filters.dateType === 'inactive' ? 'created' : filters.dateType);

      if (nextDirection !== filters.direction || nextDateType !== filters.dateType) {
        setFilters((prev) => ({
          ...prev,
          direction: nextDirection,
          dateType: nextDateType,
        }));
      }

      if (['Import', 'Export', 'Delivered', 'Deleted'].includes(tabKey)) {
        // Instant pre-population from in-memory cache if available (0ms switch!)
        const targetFilters = {
          ...filters,
          direction: nextDirection,
          dateType: nextDateType,
          ...(tabKey === 'Import' ? { clearanceType: '', customs: '' } : {}),
        };
        const sizePart = tabKey === 'Deleted' ? `_ps${inactivePageSize}` : '';
        const targetCacheKey = `${tabKey}_1${sizePart}__${serializeFilters(targetFilters, tabKey)}`;
        const cached = tabPagesCacheRef.current[targetCacheKey];
        if (cached) {
          setServerPageRows(cached.rows);
          setServerPageOperations(cached.operations || []);
          setServerTotalCount(cached.totalCount);
          setServerTotalContainers(cached.totalContainers);
          setServerTotalPages(cached.totalPages);
          setIsPageLoading(false);
        } else {
          // Clean state: immediately display expected count from counts prop instead of old tab's counts!
          setServerPageRows([]);
          setServerPageOperations([]);
          const currentTabSize = tabKey === 'Deleted' ? inactivePageSize : (tabKey === 'Delivered' ? 20 : pageSize);
          let expectedCount = 0;
          if (tabKey === 'Import') expectedCount = counts?.activeImportCount ?? 0;
          else if (tabKey === 'Export') expectedCount = counts?.activeExportCount ?? 0;
          else if (tabKey === 'Delivered') expectedCount = counts?.deliveredCount ?? 0;
          else if (tabKey === 'Deleted') expectedCount = counts?.inactiveCount ?? 0;

          setServerTotalCount(expectedCount);
          setServerTotalContainers(0);
          setServerTotalPages(Math.max(1, Math.ceil(expectedCount / currentTabSize)));
          setIsPageLoading(true);
        }
      }
    }
    if (onChangeDir) onChangeDir(tabKey);
  };

  // Helper to format Operation / entered date time: 27-OCT-2026 · 14:47 (Converts to User Local Time)
  const fmtEnteredDate = (utcStr) => {
    if (!utcStr) return '';
    const d = parseUtcDate(utcStr);
    if (!d) return '';
    const day = String(d.getDate()).padStart(2, '0');
    const month = d.toLocaleString('en-US', { month: 'short' }).toUpperCase();
    const year = d.getFullYear();
    const hours = String(d.getHours()).padStart(2, '0');
    const minutes = String(d.getMinutes()).padStart(2, '0');
    return `${day}-${month}-${year} · ${hours}:${minutes}`;
  };

  const {
    pairPromptModal,
    setPairPromptModal,
  } = usePairMerge();

  // Search input ref & Ctrl+K keyboard shortcut
  const searchInputRef = useRef(null);
  const cntrCountInputRef = useRef(null);
  const [cntrErrorModal, setCntrErrorModal] = useState(false);

  // Synchronized horizontal scroll refs & handlers
  const gridRef = useRef(null);
  const topScrollRef = useRef(null);
  const isSyncingScroll = useRef(false);
  const [tableScrollWidth, setTableScrollWidth] = useState(5500);

  const handleTopScroll = (e) => {
    if (isSyncingScroll.current) return;
    isSyncingScroll.current = true;
    if (gridRef.current && topScrollRef.current) {
      const maxTopScroll = topScrollRef.current.scrollWidth - topScrollRef.current.clientWidth;
      const maxGridScroll = gridRef.current.scrollWidth - gridRef.current.clientWidth;
      if (maxTopScroll > 0 && maxGridScroll > 0) {
        const ratio = topScrollRef.current.scrollLeft / maxTopScroll;
        gridRef.current.scrollLeft = ratio * maxGridScroll;
      } else {
        gridRef.current.scrollLeft = e.target.scrollLeft;
      }
    }
    requestAnimationFrame(() => {
      isSyncingScroll.current = false;
    });
  };

  const handleTableScroll = (e) => {
    if (isSyncingScroll.current) return;
    isSyncingScroll.current = true;
    if (topScrollRef.current && gridRef.current) {
      const maxTopScroll = topScrollRef.current.scrollWidth - topScrollRef.current.clientWidth;
      const maxGridScroll = gridRef.current.scrollWidth - gridRef.current.clientWidth;
      if (maxTopScroll > 0 && maxGridScroll > 0) {
        const ratio = gridRef.current.scrollLeft / maxGridScroll;
        topScrollRef.current.scrollLeft = ratio * maxTopScroll;
      } else {
        topScrollRef.current.scrollLeft = e.target.scrollLeft;
      }
    }
    requestAnimationFrame(() => {
      isSyncingScroll.current = false;
    });
  };

  const scrollTable = (directionOrAmount) => {
    if (!gridRef.current) return;
    if (directionOrAmount === 'start') {
      gridRef.current.scrollTo({ left: 0, behavior: 'smooth' });
    } else if (directionOrAmount === 'end') {
      gridRef.current.scrollTo({ left: gridRef.current.scrollWidth, behavior: 'smooth' });
    } else {
      gridRef.current.scrollBy({ left: directionOrAmount, behavior: 'smooth' });
    }
  };

  const handleTableWheel = (e) => {
    // If scrolling while mouse is over sticky thead header, scroll horizontally!
    if (e.target.closest('thead')) {
      e.preventDefault();
      if (gridRef.current) {
        gridRef.current.scrollLeft += e.deltaY * 1.5;
      }
    }
  };

  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Rules typed in the active toolbar reach the server ~300 ms after the last change, from page 1.
  const ruleRowsJson = fclRulesJson(ruleRows);
  useEffect(() => {
    const timer = setTimeout(() => {
      setFilters((prev) => (prev.rulesJson === ruleRowsJson ? prev : { ...prev, rulesJson: ruleRowsJson }));
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [ruleRowsJson]);

  const handleSortChange = (sortBy, sortDirection) => {
    setFilters((prev) => ({ ...prev, sortBy, sortDirection }));
    setPage(1);
  };
  const handleClearRules = () => {
    setRuleRows([newFclRule()]);
    setFilters((prev) => ({ ...prev, rulesJson: '', sortBy: '', sortDirection: 'asc' }));
    setPage(1);
  };

  // Excel / Email of the active tabs follow the toolbar; archives keep their own dropdown filters.
  const isActiveDataEntry = currentDir === 'Import' || currentDir === 'Export';
  const activeRuleParams = isActiveDataEntry
    ? { rulesJson: filters.rulesJson || undefined, sortBy: filters.sortBy || undefined, sortDirection: filters.sortBy ? filters.sortDirection : undefined }
    : {};
  const exportArchiveFilter = (v) => (isActiveDataEntry ? undefined : (v || undefined));

  // Dropdown values that exist in the current tab only (no cascading); refreshed when the tab's total changes.
  const [fclOptions, setFclOptions] = useState(null);
  useEffect(() => {
    if (!isServerSide) return undefined;
    const controller = new AbortController();
    const params =
      currentDir === 'Delivered'
        ? { status: 'Delivered', operationType: filters.direction || undefined }
        : currentDir === 'Deleted'
          ? { isDeleted: true, operationType: filters.direction || undefined }
          : { operationType: currentDir, onlyActive: true };
    getFclFilterOptions(params, { signal: controller.signal })
      .then((o) => setFclOptions(o || null))
      .catch(() => {});
    return () => controller.abort();
  }, [isServerSide, currentDir, filters.direction, serverTotalCount]);

  // New Operation Form State - all dropdowns default to empty/placeholder (-- Select --)
  const [newOp, setNewOp] = useState({
    cntrCount: 0,
    client: '',
    clientId: '',
    blOrBooking: '',
    line: '',
    shippingLineId: '',
    dest: '',
    port: '',
    portId: '',
    terminal: '',
    terminalId: '',
    freeOrCut: '',
    reqDate: '',
    reqTime: '',
    clrType: 'CERT',
    pow: '',
    powId: '',
  });

  // Click outside listener for custom status popover menu
  useEffect(() => {
    if (!statusMenuOpenRef) return;
    const handleOutsideClick = (e) => {
      if (!e.target.closest('.status-menu-container')) {
        setStatusMenuOpenRef(null);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [statusMenuOpenRef]);

  // Tab categorization: Active Import, Active Export, and Delivered
  const isDeliveredTab = currentDir === 'Delivered';

  const activeImportRows = useMemo(
    () => (entry.Import || []).filter((r) => r.status !== 'Delivered'),
    [entry.Import]
  );

  const activeExportRows = useMemo(
    () => (entry.Export || []).filter((r) => r.status !== 'Delivered'),
    [entry.Export]
  );

  const {
    checkDuplicateCarOn20,
    handleCarChange,
    handleDriverChange,
    handleMergePair,
    handleMergedColChange,
    handleMobChange,
    handleUnmergePair,
    toggleSelectOp,
    toggleUnmerge,
  } = createPairMergeActions({
    activeExportRows,
    activeImportRows,
    currentDir,
    isServerSide,
    lang,
    lookups,
    notify,
    onUpdateCell,
    serverPageRows,
    setEditingShipments,
    setMergedCols,
    setPairPromptModal,
    setSelectedOps,
    setServerPageRows,
  });

  const {
    handleAddUpdate,
    handleDrawerAddUpdate,
    openActiveDetailDrawer,
    openUpdatesModal,
  } = createContainerUpdateActions({
    activeDetailDrawer,
    activeExportRows,
    activeImportRows,
    activeUpdateRow,
    currentDir,
    currentUserName,
    drawerUpdateInputRef,
    drawerUpdateText,
    editingShipments,
    isDeliveredTab,
    isServerSide,
    lang,
    newUpdateText,
    notify,
    onUpdateCell,
    savingShipments,
    serverPageRows,
    setActiveDetailDrawer,
    setActiveUpdateRow,
    setDrawerCopied,
    setDrawerUpdateText,
    setIsSubmittingDrawerUpdate,
    setIsSubmittingUpdate,
    setNewUpdateText,
    setUpdatesModalOpen,
  });

  const deliveredRows = useMemo(() => {
    if (Array.isArray(deliveredOperations) && deliveredOperations.length > 0) {
      if (deliveredOperations[0]?._rowId || deliveredOperations[0]?._operationId) {
        return deliveredOperations;
      }
      const { entry: mapped } = mapBackendOperationsToFrontend(deliveredOperations);
      return [...(mapped.Import || []), ...(mapped.Export || [])];
    }
    return [
      ...(entry.Import || []).filter((r) => r.status === 'Delivered'),
      ...(entry.Export || []).filter((r) => r.status === 'Delivered'),
    ];
  }, [entry.Import, entry.Export, deliveredOperations]);

  // Helper to count unique shipments (operations) rather than individual container trips
  const countUniqueShipments = (rowList) => {
    const refs = new Set();
    rowList.forEach((r, idx) => {
      const ref = r._ref || r._operationId || (r.bl ? `BL-${r.bl}` : (r.booking ? `BK-${r.booking}` : `ROW-${idx}`));
      refs.add(ref);
    });
    return refs.size;
  };

  const activeImportCount = useMemo(() => countUniqueShipments(activeImportRows), [activeImportRows]);
  const activeExportCount = useMemo(() => countUniqueShipments(activeExportRows), [activeExportRows]);
  const deliveredCount = useMemo(() => countUniqueShipments(deliveredRows), [deliveredRows]);

  // Table-only "Source" column for active Import / Export (kept out of COLS so Excel, email and upload are unchanged).
  const baseCols = useMemo(
    () => (isDeliveredTab ? (COLS.Delivered || COLS.Export || []) : (COLS[currentDir] || [])),
    [isDeliveredTab, currentDir]
  );
  const cols = useMemo(() => {
    if (isDeliveredTab || (currentDir !== 'Import' && currentDir !== 'Export')) return baseCols;
    const at = baseCols.findIndex((c) => c.k === 'opEntered');
    const next = [...baseCols];
    next.splice(at < 0 ? next.length : at, 0, SOURCE_COL);
    return next;
  }, [baseCols, isDeliveredTab, currentDir]);
  const rows = isDeliveredTab
    ? (isServerSide ? serverPageRows : deliveredRows)
    : isServerSide
      ? (serverPageRows.length > 0 && serverPageRows[0].operationType && serverPageRows[0].operationType !== currentDir ? [] : serverPageRows)
      : currentDir === 'Export'
        ? activeExportRows
        : activeImportRows;

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    if (currentDir !== 'Import' && currentDir !== 'Export') {
      notify(
        lang === 'ar'
          ? 'لا يمكن إنشاء عملية جديدة أثناء التواجد في تبويب (المسلّمة) أو (غير النشطة). يرجى اختيار تبويب (وارد) أو (صادر) أولاً.'
          : 'Cannot create a new operation while in Delivered or Inactive tabs. Please select Import or Export first.',
        'error'
      );
      return;
    }

    if (!newOp.client && !newOp.clientId) {
      notify(lang === 'ar' ? 'يرجى اختيار العميل أولاً' : 'Please select a Client', 'warning');
      return;
    }

    if (!newOp.blOrBooking.trim()) {
      notify(
        currentDir === 'Import'
          ? (lang === 'ar' ? 'يرجى إدخال رقم البوليصة M/BL' : 'Please enter M/BL')
          : (lang === 'ar' ? 'يرجى إدخال رقم البوكينج' : 'Please enter Booking No.'),
        'warning'
      );
      return;
    }

    const enteredRef = newOp.blOrBooking.trim().toLowerCase();
    if (currentDir === 'Import') {
      const exists = (entry?.Import || []).some((r) => r.bl && r.bl.trim().toLowerCase() === enteredRef);
      if (exists) {
        notify(
          lang === 'ar'
            ? `رقم بوليصة الشحن (M/BL) "${newOp.blOrBooking.trim()}" مسجل بالفعل في شحنات الوارد.`
            : `M/BL Number "${newOp.blOrBooking.trim()}" already exists in Import shipments.`,
          'error'
        );
        return;
      }
    } else if (currentDir === 'Export') {
      const exists = (entry?.Export || []).some((r) => r.booking && r.booking.trim().toLowerCase() === enteredRef);
      if (exists) {
        notify(
          lang === 'ar'
            ? `رقم البوكينج (Booking #) "${newOp.blOrBooking.trim()}" مسجل بالفعل في شحنات الصادر.`
            : `Booking Number "${newOp.blOrBooking.trim()}" already exists in Export shipments.`,
          'error'
        );
        return;
      }
    }

    const count = Number(newOp.cntrCount);
    if (!count || count <= 0) {
      setCntrErrorModal(true);
      return;
    }

    const createdBl = (newOp.blOrBooking || '').trim();
    if (onCreateOperation) {
      const createRes = await onCreateOperation(currentDir, newOp);
      if (createRes) {
        // Reset all form fields to default clean state (-- Select --)
        setNewOp({
          cntrCount: 0,
          client: '',
          clientId: '',
          blOrBooking: '',
          line: '',
          shippingLineId: '',
          dest: '',
          port: '',
          portId: '',
          terminal: '',
          terminalId: '',
          freeOrCut: '',
          reqDate: '',
          reqTime: '',
          clrType: 'CERT',
          pow: '',
          powId: '',
        });

        // Resolve the exact shipRef (e.g. 'OPS-2DA2AD1B') to trigger identical highlight and smooth scroll!
        let targetShipRef = typeof createRes === 'string' && createRes.startsWith('OPS-') ? createRes : null;
        if (!targetShipRef) {
          const matchRow = (entry[currentDir] || []).find(
            (r) => (r.bl && r.bl.trim().toLowerCase() === createdBl.toLowerCase()) ||
              (r.booking && r.booking.trim().toLowerCase() === createdBl.toLowerCase())
          );
          if (matchRow?._ref) {
            targetShipRef = matchRow._ref;
          }
        }
        if (!targetShipRef && typeof createRes === 'string' && createRes !== 'true') {
          targetShipRef = createRes;
        }
        if (!targetShipRef) {
          targetShipRef = createdBl;
        }

        clearTabPagesCache();
        if (searchTerm) {
          setSearchTerm("");
        }
        setPage(1);
        if (isServerSide) {
          fetchServerPage(1, '', filters, currentDir);
        }

        pendingScrollRef.current = targetShipRef;
        setHighlightedShipRef(targetShipRef);
      }
    }
  };

  // Group rows by operation reference for merging
  const groupedShipments = useMemo(() => groupShipments({ rows }), [rows]);

  // Extract unique Creators (Created By) dynamically from all available operations and lookups
  const uniqueCreators = useMemo(() => collectUniqueCreators({ deliveredOperations, deliveredRows, entry, createdBy: filters.createdBy, users: lookups?.users, serverPageOperations, serverPageRows }), [entry, serverPageRows, serverPageOperations, deliveredRows, deliveredOperations, lookups?.users, filters.createdBy]);

  // Extract unique Inactive By authors for the Inactive tab filter
  const uniqueInactiveAuthors = useMemo(() => collectUniqueInactiveAuthors({ deletedOperations, createdBy: filters.createdBy, users: lookups?.users, serverPageOperations }), [serverPageOperations, deletedOperations, lookups?.users, filters.createdBy]);

  const uniqueCustoms = useMemo(() => {
    const set = new Set();
    (entry?.Export || []).forEach((r) => {
      if (r.customs && typeof r.customs === 'string' && r.customs.trim()) {
        set.add(r.customs.trim());
      }
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [entry]);

  const activeFiltersCount = useMemo(() => {
    let count = 0;
    // Active tabs: only the rules count (the archive dropdowns are not used there).
    if (currentDir === 'Import' || currentDir === 'Export') {
      return filters.rulesJson ? JSON.parse(filters.rulesJson).length : 0;
    }
    if (filters.client) count++;
    if (filters.line) count++;
    if (filters.port) count++;
    if (filters.transporter) count++;
    if (filters.containerType) count++;
    if (filters.destination) count++;
    if (currentDir === 'Export' && filters.clearanceType) count++;
    if (filters.missingDocs) count++;
    if (filters.createdBy) count++;
    if (currentDir === 'Export' && filters.customs) count++;
    if (filters.status) count++;
    if ((currentDir === 'Delivered' || currentDir === 'Deleted') && filters.direction) count++;
    if (filters.dateFrom || filters.dateTo) count++;
    return count;
  }, [filters, currentDir]);

  const handleResetFilters = () => {
    clearTabPagesCache();
    setSearchTerm('');
    setFilters({
      client: '',
      line: '',
      port: '',
      transporter: '',
      containerType: '',
      destination: '',
      clearanceType: '',
      missingDocs: '',
      createdBy: '',
      customs: '',
      status: '',
      direction: '',
      dateType: currentDir === 'Deleted' ? 'inactive' : 'created',
      dateFrom: '',
      dateTo: '',
      rulesJson: '',
      sortBy: '',
      sortDirection: 'asc',
    });
    setRuleRows([newFclRule()]);
    setPage(1);
  };

  // Filtered shipments by live search & backend criteria filters
  const filteredShipments = useMemo(() => filterShipments({ currentDir, filters, groupedShipments, searchTerm }), [groupedShipments, searchTerm, filters, currentDir]);

  // Flattened paginated rows with rowSpan metadata
  const totalShipments = isServerSide ? serverTotalCount : filteredShipments.length;

  const pagePairedDeduction = useMemo(() => countPagePairedDeduction({ groupedShipments }), [groupedShipments]);

  const countTripsInShipmentRows = (shipRows) => {
    let trips = 0;
    shipRows.forEach((r, rIdx) => {
      const isPairSecond = Boolean(r._pairId && shipRows[rIdx - 1]?._pairId === r._pairId);
      if (!isPairSecond) trips++;
    });
    return trips;
  };

  const totalTrips = useMemo(() => {
    if (isServerSide) {
      return Math.max(0, (serverTotalContainers || 0) - pagePairedDeduction);
    }
    return filteredShipments.reduce((sum, s) => sum + countTripsInShipmentRows(s), 0);
  }, [isServerSide, serverTotalContainers, pagePairedDeduction, filteredShipments]);

  const paginatedShipments = useMemo(() => {
    if (isServerSide) {
      return filteredShipments;
    }
    const start = (page - 1) * pageSize;
    return filteredShipments.slice(start, start + pageSize);
  }, [isServerSide, filteredShipments, page, pageSize]);

  // Auto-focus and scroll smoothly to the edited or newly created shipment after save / auto-refresh
  useEffect(() => {
    if (!highlightedShipRef) return;

    // 1. Ensure the user is on the page containing this shipment
    const shipIdx = filteredShipments.findIndex((rows) => isShipmentMatch(rows, highlightedShipRef));
    if (shipIdx !== -1) {
      const targetPage = Math.floor(shipIdx / pageSize) + 1;
      if (page !== targetPage) {
        setPage(targetPage);
      }
    }

    // 2. Perform smooth scroll directly to the row inside the table AND scroll the page window down
    const performScroll = () => {
      const t = String(highlightedShipRef).trim();
      const tLower = t.toLowerCase();
      const tClean = tLower.startsWith('ops-') ? tLower.slice(4) : tLower;

      let rowEl =
        document.querySelector(`[data-ship-ref="${t}" i]`) ||
        document.getElementById(`shipment-row-${t}`) ||
        document.querySelector(`[data-ship-no="${t}" i]`) ||
        document.querySelector(`[data-op-id="${t}" i]`) ||
        document.querySelector(`[data-bl="${t}" i]`) ||
        document.querySelector(`[data-booking="${t}" i]`) ||
        document.querySelector(`[data-ship-ref*="${tClean}" i]`) ||
        document.querySelector(`[data-op-id*="${tClean}" i]`);

      // Fallback: search all table rows if direct selector didn't catch due to special chars
      if (!rowEl) {
        const candidateRows = document.querySelectorAll('#eTable tbody tr[data-ship-ref]');
        for (const cr of candidateRows) {
          const cRef = (cr.getAttribute('data-ship-ref') || '').toLowerCase();
          const cBl = (cr.getAttribute('data-bl') || '').toLowerCase();
          const cBkg = (cr.getAttribute('data-booking') || '').toLowerCase();
          const cOp = (cr.getAttribute('data-op-id') || '').toLowerCase();
          if (
            cRef === tLower ||
            (tClean && cRef.includes(tClean)) ||
            (tLower && (cBl === tLower || cBkg === tLower)) ||
            (tClean && cOp.includes(tClean))
          ) {
            rowEl = cr;
            break;
          }
        }
      }

      const gridEl = gridRef?.current;

      if (rowEl) {
        // A. Scroll the internal grid container (.egrid) so the row is centered vertically
        if (gridEl) {
          const gridRect = gridEl.getBoundingClientRect();
          const rowRect = rowEl.getBoundingClientRect();
          const currentScroll = gridEl.scrollTop;
          const rowRelativeTop = rowRect.top - gridRect.top + currentScroll;
          const targetGridTop = Math.max(0, rowRelativeTop - (gridEl.clientHeight / 2) + (rowRect.height / 2));

          gridEl.scrollTo({
            top: targetGridTop,
            behavior: 'smooth',
          });
        }

        // B. Ensure the page window brings the grid / row cleanly into view if user is looking at top form
        const rowRect = rowEl.getBoundingClientRect();
        const isInViewport = rowRect.top >= 100 && rowRect.bottom <= (window.innerHeight || document.documentElement.clientHeight);
        if (!isInViewport) {
          rowEl.scrollIntoView({
            behavior: 'smooth',
            block: 'center',
          });
        }

        if (typeof rowEl.focus === 'function') {
          rowEl.focus({ preventScroll: true });
        }

        return true;
      }
      return false;
    };

    // Attempt immediately and with stagger for DOM updates/pagination
    const t1 = setTimeout(performScroll, 60);
    const t2 = setTimeout(performScroll, 180);
    const t3 = setTimeout(performScroll, 400);
    const t4 = setTimeout(performScroll, 750);
    const t5 = setTimeout(performScroll, 1200);

    // 3. Keep highlight glow visible for 5.0 seconds
    const clearTimer = setTimeout(() => {
      setHighlightedShipRef(null);
      pendingScrollRef.current = null;
    }, 5000);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
      clearTimeout(t5);
      clearTimeout(clearTimer);
    };
  }, [entry, highlightedShipRef, filteredShipments, pageSize, page]);

  // Server-paged operations with graceful fallback to props
  const activeDeliveredOperations = serverPageOperations.length > 0 || isPageLoading || searchTerm
    ? serverPageOperations
    : (deliveredOperations || []);

  const activeDeletedOperations = serverPageOperations.length > 0 || isPageLoading || searchTerm
    ? serverPageOperations
    : (deletedOperations || []);

  const totalPages = isServerSide ? serverTotalPages : (Math.ceil(totalShipments / pageSize) || 1);

  useEffect(() => {
    const updateScrollWidth = () => {
      const tableEl = document.getElementById('eTable');
      const sw = Math.max(
        gridRef.current ? gridRef.current.scrollWidth : 0,
        tableEl ? (tableEl.scrollWidth || tableEl.offsetWidth || 0) : 0
      );
      if (sw > 0) {
        setTableScrollWidth(sw);
      }
    };

    updateScrollWidth();
    const t1 = setTimeout(updateScrollWidth, 100);
    const t2 = setTimeout(updateScrollWidth, 400);

    let observer = null;
    if (gridRef.current && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(updateScrollWidth);
      observer.observe(gridRef.current);
    }

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      if (observer) observer.disconnect();
    };
  }, [cols, paginatedShipments, currentDir]);

  const {
    copyShipmentRowsToClipboard,
    handleEmailItClick,
    handleExportExcelClick,
  } = createExportEmailActions({
    activeRuleParams,
    currentDir,
    exportArchiveFilter,
    filters,
    isExecutiveMaritime,
    lang,
    mergedCols,
    notify,
    onEmailIt,
    onExportExcel,
    rows,
    selectedOps,
    setIsEmailLoading,
    setIsExportExcelLoading,
    user,
  });

  const {
    cancelEditingShipment,
    handleCheckAndEditShipment,
    handleCopyConflictData,
    handleDiscardConflictAndRefresh,
    handleDiscardDraft,
    handleRestoreDraft,
    handleRetryLockAndSave,
    handleSaveShipmentAction,
    handleTakeOverShipment,
    startEditingShipment,
  } = createShipmentEditLockActions({
    clearTabPagesCache,
    conflictModal,
    copyShipmentRowsToClipboard,
    currentDir,
    currentUserName,
    editingShipmentOpIdsRef,
    fetchServerPage,
    filters,
    isServerSide,
    lang,
    notify,
    onRestoreShipment,
    onSaveShipment,
    page,
    pendingScrollRef,
    searchTerm,
    setAvailableDrafts,
    setCheckingLock,
    setConflictModal,
    setEditingShipments,
    setHighlightedShipRef,
    setIsRetryingSave,
    setOpeningEdit,
    setSavingShipments,
    setServerPageRows,
    setShipmentErrors,
    setShipmentSnapshots,
    shipmentSnapshots,
    user,
  });


  return (
    <div className="space-y-4">
      {/* 1. Compact New Operation Form (Only shown on active Import/Export tabs; hidden in Inactive and Delivered archives) */}
      {(currentDir === 'Import' || currentDir === 'Export') && (
        formOpen ? (
          <NewOperationForm
            cntrCountInputRef={cntrCountInputRef}
            currentDir={currentDir}
            customerOptions={customerOptions}
            destinationOptions={destinationOptions}
            egyptianPortOptions={egyptianPortOptions}
            getTerminalsForPort={getTerminalsForPort}
            handleFormSubmit={handleFormSubmit}
            lang={lang}
            newOp={newOp}
            portOptions={portOptions}
            portTerminalOptions={portTerminalOptions}
            setFormOpen={setFormOpen}
            setNewOp={setNewOp}
            shippingLineOptions={shippingLineOptions}
          />
        ) : (
          <div className="flex items-center justify-between px-5 py-3 bg-white border border-slate-200/90 rounded-2xl shadow-xs transition">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-sky-500 animate-pulse" />
              <span className="text-xs font-semibold text-slate-700">
                {lang === 'ar' ? 'نموذج إدخال شحنة جديدة مخفي' : 'New operation creation form is hidden'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setFormOpen(true)}
              className="ebtn text-xs cursor-pointer flex items-center gap-1.5 bg-sky-50 text-sky-700 border border-sky-300 hover:bg-sky-100 font-semibold px-3 py-1.5 rounded-lg shadow-2xs transition"
            >
              <Plus size={14} />
              <span>{lang === 'ar' ? 'إظهار نموذج الإدخال' : 'Show form'}</span>
            </button>
          </div>
        )
      )}

      {/* 2. Direction Tabs & Action Strip (Merged Sections 5 & 2) */}
      <DirectionTabsBar
        activeExportCount={activeExportCount}
        activeImportCount={activeImportCount}
        canExportExcel={canExportExcel}
        canViewCustomsSuggestions={canViewCustomsSuggestions}
        canViewDashboard={canViewDashboard}
        counts={counts}
        currentDir={currentDir}
        customsSuggestionsCount={customsSuggestionsCount}
        deletedOperations={deletedOperations}
        deliveredOperations={deliveredOperations}
        fclRecommendedCount={fclRecommendedCount}
        handleEmailItClick={handleEmailItClick}
        handleExportExcelClick={handleExportExcelClick}
        handleTabClick={handleTabClick}
        isDeliveredTab={isDeliveredTab}
        isEmailLoading={isEmailLoading}
        isExportExcelLoading={isExportExcelLoading}
        isFclSideTab={isFclSideTab}
        lang={lang}
        onSwitchToDashboard={onSwitchToDashboard}
        onToggleLang={onToggleLang}
        serverTotalCount={serverTotalCount}
      />

      {/* 3. Search Bar & Unified Single-Row Filters Toolbar */}
      {!isFclSideTab && (
        <FiltersToolbar
          activeFiltersCount={activeFiltersCount}
          baseCols={baseCols}
          clearTabPagesCache={clearTabPagesCache}
          currentDir={currentDir}
          fclOptions={fclOptions}
          filters={filters}
          handleClearRules={handleClearRules}
          handleResetFilters={handleResetFilters}
          handleSortChange={handleSortChange}
          isActiveDataEntry={isActiveDataEntry}
          lang={lang}
          lookups={lookups}
          page={page}
          pageSize={pageSize}
          portOptions={portOptions}
          ruleRows={ruleRows}
          searchInputRef={searchInputRef}
          searchTerm={searchTerm}
          setFilters={setFilters}
          setPage={setPage}
          setRuleRows={setRuleRows}
          setSearchTerm={setSearchTerm}
          shippingLineFilterOptions={shippingLineFilterOptions}
          totalPages={totalPages}
          totalShipments={totalShipments}
          totalTrips={totalTrips}
          uniqueCreators={uniqueCreators}
          uniqueInactiveAuthors={uniqueInactiveAuthors}
        />
      )}

      {/* 5. The Grid Table, FCL View, or Inactive Operations View */}
      {currentDir === 'FCL' ? (
        <div className="my-2">
          {isLoadingFcl ? (
            <div className="flex flex-col items-center justify-center p-16 bg-white rounded-2xl border border-slate-200/90 shadow-xs gap-3">
              <RefreshCw size={28} className="animate-spin text-blue-600" />
              <span className="text-sm font-semibold text-slate-600">
                {lang === 'ar' ? 'جاري فحص وتوليد ترشيحات FCL الذكية...' : 'Analyzing & generating FCL smart recommendations...'}
              </span>
            </div>
          ) : (
            <FclTab
              matches={fclMatches}
              allData={enrichedData}
              lookups={lookups}
              approvedList={fclApprovedList}
              onApproveMatch={onApproveMatch}
              onUnapproveMatch={onUnapproveMatch}
              onRefresh={() => onRefreshFcl && onRefreshFcl()}
              lang={lang}
            />
          )}
        </div>
      ) : canViewCustomsSuggestions && currentDir === 'CustomsSuggestions' ? (
        <div className="my-2">
          <CustomsSuggestionsTab
            lookups={lookups}
            lang={lang}
            canCreate={canCreate}
            notify={notify}
            onCountChange={setCustomsSuggestionsCount}
            onOperationCreated={handleCustomsOperationCreated}
          />
        </div>
      ) : currentDir === 'Deleted' ? (
        <InactiveOperationsView
          activeDeletedOperations={activeDeletedOperations}
          activeFiltersCount={activeFiltersCount}
          clearTabPagesCache={clearTabPagesCache}
          counts={counts}
          debouncedSearchTerm={debouncedSearchTerm}
          fetchServerPage={fetchServerPage}
          filters={filters}
          handleOpenDeletedDetails={handleOpenDeletedDetails}
          handleResetFilters={handleResetFilters}
          handleTabClick={handleTabClick}
          inactivePageSize={inactivePageSize}
          isPageLoading={isPageLoading}
          lang={lang}
          onRefreshDeleted={onRefreshDeleted}
          openStatusHistoryForOp={openStatusHistoryForOp}
          page={page}
          serverTotalContainers={serverTotalContainers}
          serverTotalCount={serverTotalCount}
          serverTotalPages={serverTotalPages}
          setInactivePageSize={setInactivePageSize}
          setPage={setPage}
        />
      ) : currentDir === 'Delivered' ? (
        <DeliveredOperationsView
          activeDeliveredOperations={activeDeliveredOperations}
          canTakeOver={canTakeOver}
          clearTabPagesCache={clearTabPagesCache}
          counts={counts}
          debouncedSearchTerm={debouncedSearchTerm}
          fetchServerPage={fetchServerPage}
          filters={filters}
          handleOpenDeliveredDetails={handleOpenDeliveredDetails}
          handleTabClick={handleTabClick}
          isLoadingDelivered={isLoadingDelivered}
          isPageLoading={isPageLoading}
          lang={lang}
          onRefreshDelivered={onRefreshDelivered}
          openReopenModalForOp={openReopenModalForOp}
          openStatusHistoryForOp={openStatusHistoryForOp}
          page={page}
          searchTerm={searchTerm}
          serverTotalCount={serverTotalCount}
          serverTotalPages={serverTotalPages}
          setPage={setPage}
          setSearchTerm={setSearchTerm}
        />
      ) : (
        <ActiveShipmentsTable
          availableDrafts={availableDrafts}
          canDelete={canDelete}
          canReopen={canReopen}
          canTakeOver={canTakeOver}
          cancelEditingShipment={cancelEditingShipment}
          checkDuplicateCarOn20={checkDuplicateCarOn20}
          checkingLock={checkingLock}
          cols={cols}
          currentDir={currentDir}
          currentUserName={currentUserName}
          destinationOptions={destinationOptions}
          editingShipments={editingShipments}
          fmtEnteredDate={fmtEnteredDate}
          getTerminalsForPort={getTerminalsForPort}
          gridRef={gridRef}
          handleCarChange={handleCarChange}
          handleCheckAndEditShipment={handleCheckAndEditShipment}
          handleDiscardDraft={handleDiscardDraft}
          handleDriverChange={handleDriverChange}
          handleMergePair={handleMergePair}
          handleMergedColChange={handleMergedColChange}
          handleMobChange={handleMobChange}
          handleRestoreDraft={handleRestoreDraft}
          handleSaveShipmentAction={handleSaveShipmentAction}
          handleStatusToggle={handleStatusToggle}
          handleTableScroll={handleTableScroll}
          handleTableWheel={handleTableWheel}
          handleTakeOverShipment={handleTakeOverShipment}
          handleTopScroll={handleTopScroll}
          handleUnmergePair={handleUnmergePair}
          highlightedShipRef={highlightedShipRef}
          isDeliveredTab={isDeliveredTab}
          isLoading={isLoading}
          isLoadingDelivered={isLoadingDelivered}
          isPageLoading={isPageLoading}
          lang={lang}
          lookups={lookups}
          mergedCols={mergedCols}
          notify={notify}
          onUpdateCell={onUpdateCell}
          openActiveDetailDrawer={openActiveDetailDrawer}
          openDeleteModal={openDeleteModal}
          openReopenModal={openReopenModal}
          openStatusHistoryModal={openStatusHistoryModal}
          openUpdatesModal={openUpdatesModal}
          openingEdit={openingEdit}
          paginatedShipments={paginatedShipments}
          portOptions={portOptions}
          savingShipments={savingShipments}
          selectedOps={selectedOps}
          setSelectedOps={setSelectedOps}
          setStatusMenuOpenRef={setStatusMenuOpenRef}
          shipmentErrors={shipmentErrors}
          startEditingShipment={startEditingShipment}
          statusMenuOpenRef={statusMenuOpenRef}
          tableScrollWidth={tableScrollWidth}
          toggleSelectOp={toggleSelectOp}
          toggleUnmerge={toggleUnmerge}
          topScrollRef={topScrollRef}
          transporterOptions={transporterOptions}
          user={user}
        />
      )}

      {/* Smart 2x20' Pair Confirmation Modal */}
      {pairPromptModal && (
        <PairMergePromptModal
          handleMergePair={handleMergePair}
          lang={lang}
          pairPromptModal={pairPromptModal}
          setPairPromptModal={setPairPromptModal}
        />
      )}

      {/* 5. Updates Modal (Append-Only) matching user screenshots 2, 3, 4 */}
      {updatesModalOpen && activeUpdateRow && (
        <UpdatesModal
          activeUpdateRow={activeUpdateRow}
          currentUserName={currentUserName}
          handleAddUpdate={handleAddUpdate}
          isSubmittingUpdate={isSubmittingUpdate}
          lang={lang}
          newUpdateText={newUpdateText}
          setNewUpdateText={setNewUpdateText}
          setUpdatesModalOpen={setUpdatesModalOpen}
        />
      )}

      {/* 6. Reopen Operation Modal with Audit Logging */}
      {reopenModalOpen && reopenTarget && (
        <ReopenOperationModal
          currentUserName={currentUserName}
          handleConfirmReopen={handleConfirmReopen}
          isSubmittingReopen={isSubmittingReopen}
          lang={lang}
          reopenError={reopenError}
          reopenReason={reopenReason}
          reopenTarget={reopenTarget}
          setReopenModalOpen={setReopenModalOpen}
          setReopenReason={setReopenReason}
        />
      )}


      {/* 6.5 Confirm Delete Operation Modal */}
      {deleteModalOpen && deleteTarget && (
        <DeleteOperationModal
          currentUserName={currentUserName}
          deleteError={deleteError}
          deleteTarget={deleteTarget}
          handleConfirmDelete={handleConfirmDelete}
          isSubmittingDelete={isSubmittingDelete}
          lang={lang}
          setDeleteModalOpen={setDeleteModalOpen}
        />
      )}

      {/* Concurrency / Lock Conflict / Session Timeout Modal (Safely Preserves All User Edits) */}
      {conflictModal.isOpen && (
        <SaveConflictModal
          conflictModal={conflictModal}
          handleCopyConflictData={handleCopyConflictData}
          handleDiscardConflictAndRefresh={handleDiscardConflictAndRefresh}
          handleRetryLockAndSave={handleRetryLockAndSave}
          isRetryingSave={isRetryingSave}
          lang={lang}
        />
      )}

      {/* 7. Containers Count Validation Modal (Keeps entered form inputs completely intact) */}
      {cntrErrorModal && (
        <ContainerCountModal
          cntrCountInputRef={cntrCountInputRef}
          lang={lang}
          setCntrErrorModal={setCntrErrorModal}
        />
      )}

      {/* 8. Operation Status History & Audit Log Slide-over Drawer / Modal */}
      {statusHistoryOpen && statusHistoryTarget && (
        <StatusHistoryDrawer
          currentUserName={currentUserName}
          isLoadingStatusHistory={isLoadingStatusHistory}
          lang={lang}
          setStatusHistoryOpen={setStatusHistoryOpen}
          statusHistoryList={statusHistoryList}
          statusHistoryTarget={statusHistoryTarget}
        />
      )}

      {/* 9. Deleted Operation Full Details Slide-over Drawer / Modal */}
      {viewDeletedDetailOp && (
        <InactiveDetailsDrawer
          fmtEnteredDate={fmtEnteredDate}
          isLoadingDeletedDetail={isLoadingDeletedDetail}
          lang={lang}
          openStatusHistoryForOp={openStatusHistoryForOp}
          setViewDeletedDetailOp={setViewDeletedDetailOp}
          viewDeletedDetailOp={viewDeletedDetailOp}
        />
      )}

      {/* Slide-over Full Details Drawer for Delivered Operations (Loaded On Demand via Lazy Load) */}
      {viewDeliveredDetailOp && (
        <DeliveredDetailsDrawer
          canTakeOver={canTakeOver}
          fmtEnteredDate={fmtEnteredDate}
          isLoadingDeliveredDetail={isLoadingDeliveredDetail}
          lang={lang}
          openReopenModalForOp={openReopenModalForOp}
          openStatusHistoryForOp={openStatusHistoryForOp}
          setViewDeliveredDetailOp={setViewDeliveredDetailOp}
          viewDeliveredDetailOp={viewDeliveredDetailOp}
        />
      )}

      {/* 10. Active Operation Full Details Slide-over Drawer (Read-Only Master/Containers + Editable Latest Update) */}
      {activeDetailDrawer && !isDeliveredTab && currentDir !== 'Deleted' && (
        <ActiveDetailsDrawer
          activeDetailDrawer={activeDetailDrawer}
          activeExportRows={activeExportRows}
          activeImportRows={activeImportRows}
          canExportExcel={canExportExcel}
          closeActiveDetailDrawer={closeActiveDetailDrawer}
          copyShipmentRowsToClipboard={copyShipmentRowsToClipboard}
          currentDir={currentDir}
          currentUserName={currentUserName}
          drawerCntrBtnRefs={drawerCntrBtnRefs}
          drawerCopied={drawerCopied}
          drawerCopyTimerRef={drawerCopyTimerRef}
          drawerFocusTarget={drawerFocusTarget}
          drawerUpdateInputRef={drawerUpdateInputRef}
          drawerUpdateText={drawerUpdateText}
          drawerUpdatesSectionRef={drawerUpdatesSectionRef}
          fmtEnteredDate={fmtEnteredDate}
          handleDrawerAddUpdate={handleDrawerAddUpdate}
          isServerSide={isServerSide}
          isSubmittingDrawerUpdate={isSubmittingDrawerUpdate}
          lang={lang}
          onEmailIt={onEmailIt}
          onExportExcel={onExportExcel}
          openStatusHistoryModal={openStatusHistoryModal}
          serverPageRows={serverPageRows}
          setActiveDetailDrawer={setActiveDetailDrawer}
          setDrawerCopied={setDrawerCopied}
          setDrawerUpdateText={setDrawerUpdateText}
        />
      )}

      {/* Datalists for Vehicles and Drivers lookups */}
      <LookupDatalists
        lookups={lookups}
      />

      {/* Internal Toast Fallback */}
      {internalToast && (
        <InternalToast
          internalToast={internalToast}
          internalToastTimeoutRef={internalToastTimeoutRef}
          lang={lang}
          setInternalToast={setInternalToast}
        />
      )}
    </div>
  );
}
