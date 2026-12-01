import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import {
  Plus,
  Save,
  FileSpreadsheet,
  CheckCircle,
  Search,
  CheckCircle2,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Mail,
  Upload,
  RefreshCw,
  Edit3,
  X,
  Loader2,
  Lock,
  Unlock,
  ChevronUp,
  ChevronDown,
  AlertTriangle,
  Trash2,
  Filter,
  RotateCcw,
  LayoutDashboard,
  Globe,
  Database,
  History,
  Clock,
  ArrowRight,
  ArrowRightLeft,
  Eye,
  Copy,
  Check,
  ClipboardCheck,
} from 'lucide-react';
import FclTab from './FclTab';
import CustomsSuggestionsTab from './CustomsSuggestionsTab';
import SearchableSelect from '../../../../../components/common/SearchableSelect';
import { COLS, CONTAINER_TYPES, sortPortsWithPriority, is20Container, PAIR_MERGE_COLS } from '../constants';
import { fmtDay, fmtTime12, fixDate, normTime } from '../tptEngine';
import { normalizeContainerType, mapBackendOperationsToFrontend } from '../operationsAdapter';
import { extractErrorMessage } from '../OceanTransportDashboard';
import { addContainerUpdate, getCustomsSuggestionsCount, getFclFilterOptions, getOperationById, getOperationStatusAudits, getPagedOperations, lockOperation, unlockOperation, takeOverOperation } from '../../../../../services/operationsService';
import FclRulesToolbar from './FclRulesToolbar';
import { isEgyptianPort } from '../../../../../utils/ports';
import { ARCHIVE_ONLY_FILTERS, fclRulesJson, newFclRule } from '../fclRules';
import { useAuth } from '../../../../../auth/AuthContext';

// FCL operation Source column (Form / Import / Fcl / CustomsClearance).
const SOURCE_COL = { k: 'source', h: 'Source', ar: 'المصدر', t: 'source', g: 'g7', w: 150, uniq: true };

const SOURCE_BADGES = {
  form: { en: 'Manual', ar: 'إدخال يدوي', cls: 'bg-slate-50 text-slate-700 border-slate-200' },
  import: { en: 'Excel Import', ar: 'استيراد إكسل', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  fcl: { en: 'FCL', ar: 'FCL', cls: 'bg-blue-50 text-blue-700 border-blue-200' },
  customsclearance: { en: 'Customs Clearance', ar: 'التخليص الجمركي', cls: 'bg-teal-50 text-teal-700 border-teal-200' },
};

const SourceBadge = ({ source, lang }) => {
  const badge = SOURCE_BADGES[String(source || 'Form').toLowerCase()] || SOURCE_BADGES.form;
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold whitespace-nowrap ${badge.cls}`}>
      {lang === 'ar' ? badge.ar : badge.en}
    </span>
  );
};

export const isLockActive = (lockedAtUtc, timeoutMinutes = 10) => {
  if (!lockedAtUtc) return false;
  try {
    const lockTime = new Date(lockedAtUtc).getTime();
    if (isNaN(lockTime)) return false;
    return Date.now() - lockTime < timeoutMinutes * 60 * 1000;
  } catch {
    return false;
  }
};

export const parseUtcDate = (utcStr) => {
  if (!utcStr) return null;
  const raw = String(utcStr).trim();
  if (!raw) return null;
  // If string has date + time but no timezone indicator ('Z' or '+' or '-'), treat as UTC by appending 'Z'
  const iso = (!raw.endsWith('Z') && !raw.includes('+') && !/T.*\d{2}-\d{2}$/.test(raw))
    ? `${raw}Z`
    : raw;
  const d = new Date(iso);
  return isNaN(d.getTime()) ? null : d;
};

const fmtUpdateDateTime = (dateStr) => {
  if (!dateStr) return '';
  const d = parseUtcDate(dateStr);
  if (!d) return String(dateStr);
  const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  const day = String(d.getDate()).padStart(2, '0');
  const mon = months[d.getMonth()];
  const yr = d.getFullYear();
  const hrs = String(d.getHours()).padStart(2, '0');
  const mins = String(d.getMinutes()).padStart(2, '0');
  return `${day}-${mon}-${yr} · ${hrs}:${mins}`;
};

const fmtTimeOnly = (dateStr) => {
  if (!dateStr) return '';
  const d = parseUtcDate(dateStr);
  if (!d) return '';
  const hrs = String(d.getHours()).padStart(2, '0');
  const mins = String(d.getMinutes()).padStart(2, '0');
  return `${hrs}:${mins}`;
};


// Fast, ergonomic keyboard-driven Date Input with click picker
const FastDateInput = React.memo(function FastDateInput({
  value,
  onChange,
  disabled,
  readOnly,
  placeholder,
  isMergedCol,
  minWidth = 110,
  cellTitle,
}) {
  const [typed, setTyped] = useState(() => (value ? fmtDay(value) : ''));
  const [isFocused, setIsFocused] = useState(false);
  const hiddenDateRef = useRef(null);

  useEffect(() => {
    if (!isFocused) {
      setTyped(value ? fmtDay(value) : '');
    }
  }, [value, isFocused]);

  const commit = (raw) => {
    const trimmed = (raw || '').trim();
    if (!trimmed) {
      onChange('');
      setTyped('');
      return;
    }
    const parsed = fixDate(trimmed);
    if (parsed) {
      onChange(parsed);
      setTyped(fmtDay(parsed));
    } else {
      setTyped(value ? fmtDay(value) : '');
    }
  };

  const handleTypedChange = (e) => {
    const v = e.target.value;
    setTyped(v);
    if (v && v.trim().length >= 8) {
      const parsed = fixDate(v.trim());
      if (parsed) {
        onChange(parsed);
      }
    }
  };

  return (
    <div className="relative flex items-center w-full" style={{ minWidth: `${minWidth}px` }}>
      <input
        type="text"
        dir="ltr"
        value={typed}
        disabled={disabled}
        readOnly={readOnly}
        placeholder={placeholder || 'DD-MMM-YYYY'}
        title={cellTitle || 'اكتب التاريخ مثل 1/11 أو اضغط أيقونة التقويم'}
        onFocus={() => setIsFocused(true)}
        onChange={handleTypedChange}
        onBlur={(e) => {
          setIsFocused(false);
          commit(e.target.value);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.currentTarget.blur();
          }
        }}
        style={{
          width: '100%',
          textAlign: isMergedCol ? 'center' : 'start',
          fontWeight: isMergedCol ? '600' : 'normal',
          backgroundColor: '#ffffff',
          borderRadius: '6px',
          padding: '4px 22px 4px 6px',
          border: '1px solid #bae6fd',
          boxShadow: '0 1px 2px rgba(14, 165, 233, 0.15)',
          color: '#0f172a',
          fontSize: '11px',
        }}
      />
      {!readOnly && !disabled && (
        <button
          type="button"
          tabIndex={-1}
          onClick={() => {
            if (hiddenDateRef.current) {
              try {
                if (hiddenDateRef.current.showPicker) {
                  hiddenDateRef.current.showPicker();
                } else {
                  hiddenDateRef.current.focus();
                }
              } catch {
                hiddenDateRef.current.focus();
              }
            }
          }}
          className="absolute right-1 text-slate-400 hover:text-sky-600 p-0.5 cursor-pointer transition"
          title="Open calendar"
        >
          <Calendar size={12} />
        </button>
      )}
      <input
        ref={hiddenDateRef}
        type="date"
        tabIndex={-1}
        value={value ? String(value).slice(0, 10) : ''}
        onChange={(e) => {
          if (e.target.value) {
            onChange(e.target.value);
            setTyped(fmtDay(e.target.value));
          }
        }}
        className="sr-only"
        style={{ position: 'absolute', opacity: 0, pointerEvents: 'none', width: 0, height: 0 }}
      />
    </div>
  );
});

// Fast, ergonomic keyboard-driven Time Input with click picker
const FastTimeInput = React.memo(function FastTimeInput({
  value,
  onChange,
  disabled,
  readOnly,
  placeholder,
  isMergedCol,
  minWidth = 90,
  cellTitle,
}) {
  const [typed, setTyped] = useState(() => (value ? fmtTime12(value) : ''));
  const [isFocused, setIsFocused] = useState(false);
  const hiddenTimeRef = useRef(null);

  useEffect(() => {
    if (!isFocused) {
      setTyped(value ? fmtTime12(value) : '');
    }
  }, [value, isFocused]);

  const commit = (raw) => {
    const trimmed = (raw || '').trim();
    if (!trimmed) {
      onChange('');
      setTyped('');
      return;
    }
    const normalized = normTime(trimmed);
    if (normalized) {
      onChange(normalized);
      setTyped(fmtTime12(normalized));
    } else {
      setTyped(value ? fmtTime12(value) : '');
    }
  };

  const handleTypedTimeChange = (e) => {
    const v = e.target.value;
    setTyped(v);
    if (v && v.trim().length >= 4) {
      const norm = normTime(v.trim());
      if (norm) {
        onChange(norm);
      }
    }
  };

  return (
    <div className="relative flex items-center w-full" style={{ minWidth: `${minWidth}px` }}>
      <input
        type="text"
        dir="ltr"
        value={typed}
        disabled={disabled}
        readOnly={readOnly}
        placeholder={placeholder || 'HH:mm (e.g. 8 or 10p)'}
        title={cellTitle || 'اكتب الوقت مثل 8 أو 10p أو اضغط أيقونة الساعة'}
        onFocus={() => setIsFocused(true)}
        onChange={handleTypedTimeChange}
        onBlur={(e) => {
          setIsFocused(false);
          commit(e.target.value);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.currentTarget.blur();
          }
        }}
        style={{
          width: '100%',
          textAlign: isMergedCol ? 'center' : 'start',
          fontWeight: isMergedCol ? '600' : 'normal',
          backgroundColor: '#ffffff',
          borderRadius: '6px',
          padding: '4px 22px 4px 6px',
          border: '1px solid #bae6fd',
          boxShadow: '0 1px 2px rgba(14, 165, 233, 0.15)',
          color: '#0f172a',
          fontSize: '11px',
        }}
      />
      {!readOnly && !disabled && (
        <button
          type="button"
          tabIndex={-1}
          onClick={() => {
            if (hiddenTimeRef.current) {
              try {
                if (hiddenTimeRef.current.showPicker) {
                  hiddenTimeRef.current.showPicker();
                } else {
                  hiddenTimeRef.current.focus();
                }
              } catch {
                hiddenTimeRef.current.focus();
              }
            }
          }}
          className="absolute right-1 text-slate-400 hover:text-sky-600 p-0.5 cursor-pointer transition"
          title="Open time picker"
        >
          <Clock size={12} />
        </button>
      )}
      <input
        ref={hiddenTimeRef}
        type="time"
        tabIndex={-1}
        value={value ? normTime(value) : ''}
        onChange={(e) => {
          if (e.target.value) {
            onChange(e.target.value);
            setTyped(fmtTime12(e.target.value));
          }
        }}
        className="sr-only"
        style={{ position: 'absolute', opacity: 0, pointerEvents: 'none', width: 0, height: 0 }}
      />
    </div>
  );
});

export default function DataEntryTab({
  entry = { Import: [], Export: [] },
  ships = { Import: {}, Export: {} },
  lookups = {},
  isLoading = false,
  onRefresh,
  currentDir = 'Import',
  onChangeDir,
  onCreateOperation,
  onUpdateCell: onUpdateCellProp,
  onToggleStatus,
  onSaveShipment,
  onRestoreShipment,
  onReopenOperation,
  onExportExcel,
  onOpenUploadModal,
  onSwitchToDashboard,
  onEmailIt,
  onToggleLang,
  onSaveAllToDatabase,
  unsavedDraftsCount = 0,
  onDeleteOperation,
  deletedOperations = [],
  isLoadingDeleted = false,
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
  const [isEmailLoading, setIsEmailLoading] = useState(false);
  const [isExportExcelLoading, setIsExportExcelLoading] = useState(false);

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

  // Dedicated debounce for search text only (so typing does not spam backend)
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState(searchTerm);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchTerm(searchTerm);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  // Stable filter serializer ensuring consistent cache keys across renders
  const serializeFilters = useCallback((f = {}, dir = 'Import') => {
    const clean = {};
    Object.keys(f || {}).forEach((k) => {
      if (dir === 'Import' && (k === 'clearanceType' || k === 'customs')) return;
      if (dir !== 'Delivered' && dir !== 'Deleted' && k === 'direction') return;
      if ((dir === 'Import' || dir === 'Export') && ARCHIVE_ONLY_FILTERS.has(k)) return;
      if (dir !== 'Import' && dir !== 'Export' && (k === 'rulesJson' || k === 'sortBy' || k === 'sortDirection')) return;
      const v = f[k];
      if (v !== '' && v !== null && v !== undefined) {
        clean[k] = v;
      }
    });
    return JSON.stringify(clean);
  }, []);

  // Request sequencing and current direction refs to prevent out-of-order race conditions
  const fetchSeqRef = useRef(0);
  const currentDirRef = useRef(currentDir);
  useEffect(() => {
    currentDirRef.current = currentDir;
  }, [currentDir]);

  // High-performance in-memory cache for instant 0ms tab switching (Stale-While-Revalidate)
  const tabPagesCacheRef = useRef({});

  const clearTabPagesCache = useCallback(() => {
    tabPagesCacheRef.current = {};
  }, []);

  const fetchServerPage = useCallback(
    async (
      targetPage = 1,
      targetSearch = '',
      targetFilters = {},
      targetDir = 'Import',
      isSilent = false
    ) => {
      if (!['Import', 'Export', 'Delivered', 'Deleted'].includes(targetDir)) return;
      const seq = ++fetchSeqRef.current;
      if (!isSilent) {
        setIsPageLoading(true);
      }
      try {
        const cleanSearch = targetSearch?.trim() || '';
        const currentTabSize = targetDir === 'Deleted' ? inactivePageSize : (targetDir === 'Delivered' ? 20 : pageSize);
        const isDelivered = targetDir === 'Delivered';
        const isDeleted = targetDir === 'Deleted';

        const activeTab = targetDir === 'Import' || targetDir === 'Export';
        const archiveFilter = (v) => (activeTab ? undefined : (v || undefined));
        const res = await getPagedOperations({
          page: targetPage,
          pageSize: currentTabSize,
          operationType: (isDelivered || isDeleted) ? (targetFilters.direction || undefined) : targetDir,
          status: isDelivered ? 'Delivered' : (isDeleted ? undefined : (targetFilters.status || undefined)),
          onlyActive: (isDelivered || isDeleted) ? false : true,
          isDeleted: isDeleted,
          search: cleanSearch || undefined,
          client: archiveFilter(targetFilters.client),
          line: archiveFilter(targetFilters.line),
          port: archiveFilter(targetFilters.port),
          transporter: archiveFilter(targetFilters.transporter),
          containerType: archiveFilter(targetFilters.containerType),
          destination: archiveFilter(targetFilters.destination),
          clearanceType: (targetDir === 'Export' || (isDelivered && targetFilters.direction === 'Export')) ? (archiveFilter(targetFilters.clearanceType)) : undefined,
          missingDocs: archiveFilter(targetFilters.missingDocs),
          createdBy: archiveFilter(targetFilters.createdBy),
          customs: (targetDir === 'Export' || (isDelivered && targetFilters.direction === 'Export')) ? (archiveFilter(targetFilters.customs)) : undefined,
          dateType: targetFilters.dateType || undefined,
          dateFrom: archiveFilter(targetFilters.dateFrom),
          dateTo: archiveFilter(targetFilters.dateTo),
          rulesJson: activeTab ? (targetFilters.rulesJson || undefined) : undefined,
          sortBy: activeTab ? (targetFilters.sortBy || undefined) : undefined,
          sortDirection: activeTab && targetFilters.sortBy ? targetFilters.sortDirection : undefined,
        });

        // Discard response if user changed tab or triggered a newer request while this one was inflight
        if (seq !== fetchSeqRef.current || currentDirRef.current !== targetDir) {
          return;
        }

        if (res && Array.isArray(res.items)) {
          let mappedRows = [];
          if (targetDir === 'Import' || targetDir === 'Export') {
            const { entry: mapped } = mapBackendOperationsToFrontend(res.items);
            mappedRows = mapped[targetDir] || [];
          } else if (targetDir === 'Delivered') {
            const { entry: mapped } = mapBackendOperationsToFrontend(res.items);
            if (targetFilters.direction === 'Import') {
              mappedRows = mapped.Import || [];
            } else if (targetFilters.direction === 'Export') {
              mappedRows = mapped.Export || [];
            } else {
              mappedRows = [...(mapped.Import || []), ...(mapped.Export || [])];
            }
          } else {
            const { entry: mapped } = mapBackendOperationsToFrontend(res.items);
            mappedRows = [...(mapped.Import || []), ...(mapped.Export || [])];
          }

          setServerPageRows(mappedRows);
          setServerPageOperations(res.items);
          setServerTotalCount(res.totalCount ?? 0);
          setServerTotalContainers(res.totalContainersCount ?? 0);
          setServerTotalPages(
            res.totalPages ?? Math.max(1, Math.ceil((res.totalCount ?? 0) / currentTabSize))
          );

          // Save to fast in-memory cache using stable serialized key
          const sizePart = targetDir === 'Deleted' ? `_ps${inactivePageSize}` : '';
          const cacheKey = `${targetDir}_${targetPage}${sizePart}_${cleanSearch}_${serializeFilters(targetFilters, targetDir)}`;
          tabPagesCacheRef.current[cacheKey] = {
            rows: mappedRows,
            operations: res.items,
            totalCount: res.totalCount ?? 0,
            totalContainers: res.totalContainersCount ?? 0,
            totalPages: res.totalPages ?? Math.max(1, Math.ceil((res.totalCount ?? 0) / currentTabSize)),
          };
        }
      } catch (err) {
        if (seq === fetchSeqRef.current) {
          console.error('Failed to fetch server page:', err);
        }
      } finally {
        if (seq === fetchSeqRef.current && currentDirRef.current === targetDir) {
          setIsPageLoading(false);
        }
      }
    },
    [pageSize, inactivePageSize, serializeFilters]
  );

  // Server-side fetch: Instant 0ms execution on Tab switch & Pagination with Stale-While-Revalidate
  useEffect(() => {
    if (!isServerSide) return;

    const cleanSearch = debouncedSearchTerm?.trim() || '';
    const sizePart = currentDir === 'Deleted' ? `_ps${inactivePageSize}` : '';
    const cacheKey = `${currentDir}_${page}${sizePart}_${cleanSearch}_${serializeFilters(filters, currentDir)}`;
    const cached = tabPagesCacheRef.current[cacheKey];

    if (cached) {
      // 0ms INSTANT SWITCH from in-memory cache!
      setServerPageRows(cached.rows);
      setServerPageOperations(cached.operations || []);
      setServerTotalCount(cached.totalCount);
      setServerTotalContainers(cached.totalContainers);
      setServerTotalPages(cached.totalPages);
      setIsPageLoading(false);

      // Silently refresh in background without freezing UI
      fetchServerPage(page, cleanSearch, filters, currentDir, true);
    } else {
      // Immediate fetch (no delay!)
      fetchServerPage(page, cleanSearch, filters, currentDir, false);
    }
  }, [isServerSide, page, debouncedSearchTerm, filters, currentDir, fetchServerPage, serializeFilters]);

  // Pre-warm Export and Delivered page 1 in background on initial load so switching is instant 0ms
  const hasPrewarmedRef = useRef(false);
  useEffect(() => {
    if (currentDir === 'Import' && serverPageRows.length > 0 && !hasPrewarmedRef.current) {
      hasPrewarmedRef.current = true;
      fetchServerPage(1, '', {}, 'Export', true);
      fetchServerPage(1, '', {}, 'Delivered', true);
    }
  }, [currentDir, serverPageRows.length, fetchServerPage]);

  // Selected Operations state for checkbox column
  const [selectedOps, setSelectedOps] = useState(new Set());

  // Memoized Lookup options for SearchableSelect (ultra-fast search across 14,000+ items)
  const customerOptions = useMemo(() => {
    return (lookups.customers || []).map((c) => ({
      value: c.customerId || c.id,
      label: c.companyName || c.name,
      item: c,
    }));
  }, [lookups.customers]);

  const shippingLineOptions = useMemo(() => {
    return (lookups.shippingLines || []).map((l) => ({
      value: l.id,
      label: l.abbreviation ? `${l.abbreviation} - ${l.name}` : l.name,
      sublabel: l.abbreviation,
      searchStr: `${l.abbreviation || ''} ${l.name || ''}`,
      item: l,
    }));
  }, [lookups.shippingLines]);

  const shippingLineFilterOptions = useMemo(() => {
    return (lookups.shippingLines || []).map((l) => ({
      value: l.name,
      label: l.abbreviation ? `${l.abbreviation} - ${l.name}` : l.name,
      sublabel: l.abbreviation,
      searchStr: `${l.abbreviation || ''} ${l.name || ''}`,
      item: l,
    }));
  }, [lookups.shippingLines]);

  const portOptions = useMemo(() => {
    const sorted = sortPortsWithPriority(lookups.ports || []);
    return sorted.map((p) => {
      const code = (p.code || '').toUpperCase();
      let alias = '';
      if (code === 'EGAIS' || code === 'EGSOK' || code === 'EGSKN') alias = 'sokhna sukhna السخنة السخنه';
      else if (code === 'EGADA') alias = 'adabiya adabiyah الأدبية الادبية الادبيه الأدبيه';
      else if (code === 'EGALY') alias = 'alexandria iskandariya إسكندرية اسكندرية اسكندريه الإسكندرية';
      else if (code === 'EGEDK') alias = 'dekheila dekhela الدخيلة الدخيله';
      else if (code === 'EGAKI' || code === 'EGAMO') alias = 'abu kir abukir أبوقير ابو قير ابوقير';
      else if (code === 'EGPSE') alias = 'port said east east port said tafreaa بورسعيد شرق شرق بورسعيد تفريعة';
      else if (code === 'EGPSD' || code === 'EGPSW') alias = 'port said port said west بورسعيد بورسعيد غرب';
      else if (code === 'EGDAM') alias = 'damietta دمياط';

      return {
        value: p.id,
        label: p.code ? `${p.name} (${p.code})` : p.name,
        sublabel: p.code,
        searchStr: `${p.name || ''} ${p.code || ''} ${alias}`.trim(),
        item: p,
      };
    });
  }, [lookups.ports]);

  // Import POD and Export POL are Egyptian ports only (same priority order). Export POD / POW and the
  // port filter keep the full world list in portOptions.
  const egyptianPortOptions = useMemo(() => portOptions.filter((o) => isEgyptianPort(o.item)), [portOptions]);

  const portTerminalOptions = useMemo(() => {
    return (lookups.portTerminals || []).map((t) => ({
      value: t.id,
      label: t.code ? `${t.name} (${t.code})` : t.name,
      sublabel: t.code,
      searchStr: `${t.name || ''} ${t.code || ''} ${t.arabicName || ''}`.trim(),
      portId: t.portId,
      item: t,
    }));
  }, [lookups.portTerminals]);

  const getTerminalsForPort = useCallback(
    (portId) => {
      if (!portId) return [];
      return portTerminalOptions.filter((t) => t.portId === portId);
    },
    [portTerminalOptions]
  );

  const destinationOptions = useMemo(() => {
    return (lookups.destinations || []).map((d) => {
      const name = typeof d === 'string' ? d : d.name;
      return { value: name, label: name };
    });
  }, [lookups.destinations]);

  const transporterOptions = useMemo(() => {
    return (lookups.transporters || []).map((t) => ({
      value: t.id || t.name,
      label: t.name,
      item: t,
    }));
  }, [lookups.transporters]);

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
  const editingShipmentOpIdsRef = useRef({});
  const [availableDrafts, setAvailableDrafts] = useState({});
  const [checkingLock, setCheckingLock] = useState({});
  const [openingEdit, setOpeningEdit] = useState({});
  const [conflictModal, setConflictModal] = useState({
    isOpen: false,
    shipRef: '',
    shipRows: [],
    freshRows: null,
    errMsg: '',
    opId: null,
    conflictType: 'TIMEOUT',
    lockerName: '',
  });
  const [isRetryingSave, setIsRetryingSave] = useState(false);

  // Tab Close / Pagehide keepalive beacon to immediately release lock (Case 3)
  useEffect(() => {
    const handleUnload = () => {
      const activeOpIds = Object.values(editingShipmentOpIdsRef.current || {});
      if (activeOpIds.length === 0) return;

      const accessToken = localStorage.getItem('accessToken');
      const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '');

      for (const opId of activeOpIds) {
        try {
          fetch(`${API_BASE_URL}/api/operations/${opId}/unlock`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
            },
            body: JSON.stringify({ force: false }),
            keepalive: true,
          });
        } catch (e) {
          // ignore keepalive beacon errors during unload
        }
      }
    };

    window.addEventListener('pagehide', handleUnload);
    window.addEventListener('beforeunload', handleUnload);

    return () => {
      window.removeEventListener('pagehide', handleUnload);
      window.removeEventListener('beforeunload', handleUnload);
    };
  }, []);

  // Heartbeat every 3.5 minutes to maintain active editing lock while user is typing (Case 6)
  useEffect(() => {
    const interval = setInterval(() => {
      const activeShipRefs = Object.keys(editingShipments).filter((k) => editingShipments[k]);
      if (activeShipRefs.length === 0) return;

      activeShipRefs.forEach((shipRef) => {
        const opId = editingShipmentOpIdsRef.current[shipRef];
        if (opId) {
          lockOperation(opId).catch((err) => {
            console.warn(`Heartbeat lock renewal failed for ${opId}:`, err);
          });
        }
      });
    }, 210000); // 3.5 minutes

    return () => clearInterval(interval);
  }, [editingShipments]);

  const hasShipmentEdits = (currentRows, snapshotRows) => {
    if (!currentRows || !snapshotRows) return false;
    if (currentRows.length !== snapshotRows.length) return true;

    const editableKeys = [
      'shipNo', 'vol', 'cert', 'client', 'bl', 'booking', 'line', 'dest', 'pod', 'pol', 'pow', 'terminal', 'terminalId',
      'free', 'reqDate', 'reqTime', 'arrDate', 'arrTime', 'gateOut', 'gateOutT',
      'size', 'cntr', 'trucker', 'car', 'driver', 'mob', 'checkout', 'invRcv',
      'missDoc', 'missRcv', 'status', 'clrType', 'customs', 'cut'
    ];

    for (let i = 0; i < currentRows.length; i++) {
      const cur = currentRows[i];
      const snap = snapshotRows[i];
      if (!snap) return true;

      for (const k of editableKeys) {
        const vCur = (cur[k] ?? '').toString().trim();
        const vSnap = (snap[k] ?? '').toString().trim();
        if (vCur !== vSnap) {
          return true;
        }
      }
    }
    return false;
  };

  const updateOperationRowsInTable = (opId, shipRef, freshRows) => {
    if (!freshRows || freshRows.length === 0) return;
    if (isServerSide) {
      setServerPageRows((prev) => {
        const firstIdx = prev.findIndex((r) => r._operationId === opId || r._ref === shipRef);
        if (firstIdx === -1) return prev;
        const oldRowsCount = prev.filter((r) => r._operationId === opId || r._ref === shipRef).length;
        const next = [...prev];
        next.splice(firstIdx, oldRowsCount, ...freshRows);
        return next;
      });
    }
    if (onRestoreShipment) {
      onRestoreShipment(currentDir, shipRef, freshRows);
    }
  };

  const startEditingShipment = async (shipRef, shipRows, isAlreadyLocked = false) => {
    if (!shipRows || shipRows.length === 0) return;
    if (shipRows[0]?.status === 'Delivered') {
      notify(
        lang === 'ar'
          ? 'العملية مُسلّمة (Delivered). لإجراء تعديلات عليها، يجب تغيير الحالة إلى Open أو إعادة فتحها أولاً.'
          : 'Delivered operations cannot be edited. Please reopen first.',
        'warning'
      );
      return;
    }

    const firstRow = shipRows[0];
    const opId = firstRow?._operationId;
    const currentUserId = user?.id || user?.userId;
    let targetRows = shipRows;

    // Check if locked by another user (Action Gate - Case 1 & Case 7)
    if (!isAlreadyLocked && opId) {
      if (
        firstRow._lockedByUserId &&
        String(firstRow._lockedByUserId).toLowerCase() !== String(currentUserId).toLowerCase() &&
        isLockActive(firstRow._lockedAtUtc, 10)
      ) {
        notify(
          lang === 'ar'
            ? `الشحنة قيد التعديل حالياً بواسطة (${firstRow._lockedByName || 'موظف آخر'}). لا يمكن تعديلها في نفس الوقت.`
            : `Shipment is currently locked by (${firstRow._lockedByName || 'another user'}). Concurrent editing is prevented.`,
          'warning'
        );
        return;
      }

      setOpeningEdit((prev) => ({ ...prev, [shipRef]: true }));

      try {
        await lockOperation(opId);
        editingShipmentOpIdsRef.current[shipRef] = opId;
        firstRow._lockedByUserId = currentUserId;
        firstRow._lockedByName = currentUserName;
        firstRow._lockedAtUtc = new Date().toISOString();

        // Fetch latest saved data from the database so the user edits the freshest state
        try {
          const freshOp = await getOperationById(opId);
          if (freshOp) {
            const { entry: mapped } = mapBackendOperationsToFrontend([freshOp]);
            const freshRows = mapped[currentDir] || [];
            if (freshRows.length > 0) {
              targetRows = freshRows;
              targetRows.forEach((r) => {
                r._lockedByUserId = currentUserId;
                r._lockedByName = currentUserName;
                r._lockedAtUtc = new Date().toISOString();
              });
              updateOperationRowsInTable(opId, shipRef, targetRows);
            }
          }
        } catch (fetchErr) {
          console.warn('Could not fetch fresh operation data on startEdit, continuing with current rows:', fetchErr);
        }
      } catch (err) {
        const errMsg = extractErrorMessage(err);
        const lockerName = err.response?.data?.lockedByName || err.response?.data?.error || errMsg;
        notify(
          lang === 'ar'
            ? `تعذر فتح التعديل: الشحنة قيد التعديل حالياً بواسطة (${lockerName}).`
            : `Cannot edit: shipment is currently being edited by (${lockerName}).`,
          'warning'
        );
        if (isServerSide) {
          fetchServerPage(page, searchTerm, filters, currentDir, true);
        }
        return;
      } finally {
        setOpeningEdit((prev) => {
          const next = { ...prev };
          delete next[shipRef];
          return next;
        });
      }
    } else if (opId) {
      editingShipmentOpIdsRef.current[shipRef] = opId;
    }

    // Check if an unsaved local draft exists for this shipment (only if it has real differences)
    try {
      const draftKey = `ocean_draft_${shipRef}`;
      const savedRaw = localStorage.getItem(draftKey);
      if (savedRaw) {
        const parsed = JSON.parse(savedRaw);
        if (parsed?.rows && hasShipmentEdits(parsed.rows, targetRows)) {
          setAvailableDrafts((prev) => ({ ...prev, [shipRef]: true }));
        } else {
          // If draft has no real changes compared to current data, clean it up!
          localStorage.removeItem(draftKey);
          setAvailableDrafts((prev) => {
            const next = { ...prev };
            delete next[shipRef];
            return next;
          });
        }
      }
    } catch (e) {
      // ignore localStorage errors
    }

    setShipmentSnapshots((prev) => ({
      ...prev,
      [shipRef]: targetRows.map((r) => ({ ...r })),
    }));
    setShipmentErrors((prev) => {
      const next = { ...prev };
      delete next[shipRef];
      return next;
    });
    setEditingShipments((prev) => ({ ...prev, [shipRef]: true }));
  };

  const cancelEditingShipment = async (shipRef) => {
    const opId = editingShipmentOpIdsRef.current[shipRef] || shipmentSnapshots[shipRef]?.[0]?._operationId;
    if (opId) {
      try {
        await unlockOperation(opId);
      } catch (e) {
        console.warn('Unlock on cancel failed:', e);
      }
      delete editingShipmentOpIdsRef.current[shipRef];
    }

    // Restore table row to true server data (including colleague's latest saved edits)
    if (opId) {
      try {
        const freshOp = await getOperationById(opId);
        if (freshOp) {
          const { entry: mapped } = mapBackendOperationsToFrontend([freshOp]);
          const freshRows = mapped[currentDir] || [];
          if (freshRows.length > 0) {
            updateOperationRowsInTable(opId, shipRef, freshRows);
          }
        }
      } catch (err) {
        console.warn('Could not fetch fresh operation data on cancel, restoring snapshot:', err);
        const snapshot = shipmentSnapshots[shipRef];
        if (snapshot) {
          updateOperationRowsInTable(opId, shipRef, snapshot);
        }
      }
    } else {
      const snapshot = shipmentSnapshots[shipRef];
      if (snapshot) {
        updateOperationRowsInTable(opId, shipRef, snapshot);
      }
    }

    setEditingShipments((prev) => {
      const next = { ...prev };
      delete next[shipRef];
      return next;
    });
    setShipmentSnapshots((prev) => {
      const next = { ...prev };
      delete next[shipRef];
      return next;
    });
    setShipmentErrors((prev) => {
      const next = { ...prev };
      delete next[shipRef];
      return next;
    });
  };

  const handleTakeOverShipment = async (shipRef, shipRows) => {
    if (!shipRows || shipRows.length === 0) return;
    const opId = shipRows[0]?._operationId;
    if (!opId) return;

    try {
      await takeOverOperation(opId);

      let targetRows = shipRows;
      try {
        const freshOp = await getOperationById(opId);
        if (freshOp) {
          const { entry: mapped } = mapBackendOperationsToFrontend([freshOp]);
          const freshRows = mapped[currentDir] || [];
          if (freshRows.length > 0) {
            targetRows = freshRows;
            updateOperationRowsInTable(opId, shipRef, freshRows);
          }
        }
      } catch (fetchErr) {
        console.warn('Could not fetch fresh operation data on takeover:', fetchErr);
      }

      notify(
        lang === 'ar'
          ? 'تم سحب القفل بنجاح كمدير وجلب أحدث البيانات، وجاري فتح التعديل الآن'
          : 'Lock seized successfully as manager and latest data loaded. Edit mode active.',
        'success'
      );
      targetRows.forEach((r) => {
        r._lockedByUserId = user?.id || user?.userId;
        r._lockedByName = currentUserName;
        r._lockedAtUtc = new Date().toISOString();
      });
      await startEditingShipment(shipRef, targetRows, true);
    } catch (err) {
      const errMsg = extractErrorMessage(err);
      notify(errMsg, 'error');
    }
  };

  const handleCheckAndEditShipment = async (shipRef, shipRows) => {
    if (!shipRows || shipRows.length === 0) return;
    const firstRow = shipRows[0];
    const opId = firstRow?._operationId;
    if (!opId) return;

    const currentUserId = user?.id || user?.userId;
    setCheckingLock((prev) => ({ ...prev, [shipRef]: true }));

    try {
      // 1. Acquire lock on server
      await lockOperation(opId);

      // 2. Fetch the latest saved data from the database so User A's changes appear immediately
      let targetRows = shipRows;
      try {
        const freshOp = await getOperationById(opId);
        if (freshOp) {
          const { entry: mapped } = mapBackendOperationsToFrontend([freshOp]);
          const freshRows = mapped[currentDir] || [];
          if (freshRows.length > 0) {
            targetRows = freshRows;
            updateOperationRowsInTable(opId, shipRef, freshRows);
          }
        }
      } catch (fetchErr) {
        console.warn('Could not fetch fresh operation data, continuing with current rows:', fetchErr);
      }

      // 3. Mark lock as held by current user
      editingShipmentOpIdsRef.current[shipRef] = opId;
      targetRows.forEach((r) => {
        r._lockedByUserId = currentUserId;
        r._lockedByName = currentUserName;
        r._lockedAtUtc = new Date().toISOString();
      });

      notify(
        lang === 'ar'
          ? 'تم تحرير الشحنة وجلب أحدث التعديلات بنجاح! وضع التعديل متاح الآن.'
          : 'Lock acquired and latest data loaded! Edit mode active.',
        'success'
      );

      // 4. Start editing the fresh rows
      await startEditingShipment(shipRef, targetRows, true);
    } catch (err) {
      const errMsg = extractErrorMessage(err);
      const lockerName = err.response?.data?.lockedByName || err.response?.data?.error || errMsg;
      notify(
        lang === 'ar'
          ? `الشحنة ما زالت قيد التعديل حالياً بواسطة (${lockerName}).`
          : `Shipment is still being edited by (${lockerName}).`,
        'warning'
      );
      if (err.response?.data?.lockedByName) {
        shipRows.forEach((r) => {
          r._lockedByName = err.response.data.lockedByName;
        });
      }
    } finally {
      setCheckingLock((prev) => ({ ...prev, [shipRef]: false }));
    }
  };

  const handleSaveShipmentAction = async (shipRef, shipRows) => {
    if (!shipRows || shipRows.length === 0) return;

    // Client-side validations adhering to backend Validators
    if (currentDir === 'Export') {
      for (let i = 0; i < shipRows.length; i++) {
        const r = shipRows[i];
        if (r.cntr && r.cntr.trim().length > 11) {
          setShipmentErrors((prev) => ({
            ...prev,
            [shipRef]:
              lang === 'ar'
                ? `رقم الحاوية لا يمكن أن يتجاوز 11 حرفاً في الصادر (الحاوية #${i + 1})`
                : `Container number cannot exceed 11 characters in Export`,
          }));
          return;
        }
      }
    } else {
      for (let i = 0; i < shipRows.length; i++) {
        const r = shipRows[i];
        if (r.cntr && r.cntr.trim().length > 20) {
          setShipmentErrors((prev) => ({
            ...prev,
            [shipRef]:
              lang === 'ar'
                ? `رقم الحاوية لا يمكن أن يتجاوز 20 حرفاً (الحاوية #${i + 1})`
                : `Container number cannot exceed 20 characters in Import`,
          }));
          return;
        }
      }
    }

    setSavingShipments((prev) => ({ ...prev, [shipRef]: true }));
    setShipmentErrors((prev) => {
      const next = { ...prev };
      delete next[shipRef];
      return next;
    });

    const firstRow = shipRows[0];
    const opId = firstRow?._operationId;
    const currentUserId = user?.id || user?.userId;

    if (opId) {
      try {
        // Pre-save Concurrency & Stale Check: Fetch latest operation from server to verify lock & state
        const freshOp = await getOperationById(opId);
        if (freshOp) {
          const { entry: mapped } = mapBackendOperationsToFrontend([freshOp]);
          const freshRows = mapped[currentDir] || [];

          // Case A: Is the operation actively locked by another user?
          const isLockedByOther =
            freshOp.lockedByUserId &&
            String(freshOp.lockedByUserId).toLowerCase() !== String(currentUserId).toLowerCase() &&
            isLockActive(freshOp.lockedAtUtc, 10);

          if (isLockedByOther) {
            const lockerName = freshOp.lockedByName || 'موظف آخر';
            try {
              localStorage.setItem(
                `ocean_draft_${shipRef}`,
                JSON.stringify({
                  shipRef,
                  dir: currentDir,
                  savedAt: new Date().toISOString(),
                  rows: shipRows,
                })
              );
              setAvailableDrafts((prev) => ({ ...prev, [shipRef]: true }));
            } catch (e) { }

            setConflictModal({
              isOpen: true,
              shipRef,
              shipRows,
              freshRows,
              errMsg: lang === 'ar'
                ? `الشحنة قيد التعديل حالياً بواسطة (${lockerName}). لا يمكن الحفظ في نفس الوقت.`
                : `Shipment is currently locked by (${lockerName}). Concurrent save prevented.`,
              opId,
              conflictType: 'LOCKED_BY_OTHER',
              lockerName,
            });
            setSavingShipments((prev) => ({ ...prev, [shipRef]: false }));
            return;
          }

          // Case B: Did another user modify and save this shipment while current user was away?
          const snapshot = shipmentSnapshots[shipRef];
          if (snapshot && freshRows.length > 0 && hasShipmentEdits(freshRows, snapshot)) {
            try {
              localStorage.setItem(
                `ocean_draft_${shipRef}`,
                JSON.stringify({
                  shipRef,
                  dir: currentDir,
                  savedAt: new Date().toISOString(),
                  rows: shipRows,
                })
              );
              setAvailableDrafts((prev) => ({ ...prev, [shipRef]: true }));
            } catch (e) { }

            setConflictModal({
              isOpen: true,
              shipRef,
              shipRows,
              freshRows,
              errMsg: lang === 'ar'
                ? 'قام موظف آخر بتعديل وحفظ هذه الشحنة أثناء غيابك. تم إيقاف الحفظ لحماية البيانات.'
                : 'Another user modified and saved this shipment while you were away. Save stopped to prevent overwriting.',
              opId,
              conflictType: 'MODIFIED_BY_OTHER',
              lockerName: freshOp.lockedByName || '',
            });
            setSavingShipments((prev) => ({ ...prev, [shipRef]: false }));
            return;
          }

          // Case C: Nobody modified it in your absence! Ensure lock is active before saving
          try {
            await lockOperation(opId);
            editingShipmentOpIdsRef.current[shipRef] = opId;
          } catch (lockErr) {
            console.warn('Auto-renew lock before save note:', lockErr);
          }
        }
      } catch (checkErr) {
        console.warn('Pre-save concurrency check network fallback:', checkErr);
      }
    }

    try {
      if (onSaveShipment) {
        const success = await onSaveShipment(currentDir, shipRef, shipRows);
        if (success) {
          try {
            localStorage.removeItem(`ocean_draft_${shipRef}`);
            setAvailableDrafts((prev) => {
              const next = { ...prev };
              delete next[shipRef];
              return next;
            });
          } catch (e) {
            // ignore
          }
          delete editingShipmentOpIdsRef.current[shipRef];
          clearTabPagesCache();
          if (isServerSide) {
            fetchServerPage(page, searchTerm, filters, currentDir);
          }
          pendingScrollRef.current = shipRef;
          setHighlightedShipRef(shipRef);
          setEditingShipments((prev) => {
            const next = { ...prev };
            delete next[shipRef];
            return next;
          });
          setShipmentSnapshots((prev) => {
            const next = { ...prev };
            delete next[shipRef];
            return next;
          });
          setShipmentErrors((prev) => {
            const next = { ...prev };
            delete next[shipRef];
            return next;
          });
        } else {
          setShipmentErrors((prev) => ({
            ...prev,
            [shipRef]:
              lang === 'ar'
                ? 'تعذر الحفظ (تأكد من تسجيل العملية في قاعدة البيانات)'
                : 'Failed to save shipment',
          }));
        }
      }
    } catch (err) {
      const errMsg = extractErrorMessage(err);
      const isLockConflict =
        err?.response?.status === 409 ||
        errMsg.includes('locked by') ||
        errMsg.includes('قيد التعديل') ||
        errMsg.includes('القفل');

      if (isLockConflict) {
        // Safe Recovery Modal: Save local draft ONLY if actual edits were made!
        const snapshot = shipmentSnapshots[shipRef];
        const isDirty = hasShipmentEdits(shipRows, snapshot);

        if (isDirty) {
          try {
            const draftKey = `ocean_draft_${shipRef}`;
            localStorage.setItem(
              draftKey,
              JSON.stringify({
                shipRef,
                dir: currentDir,
                savedAt: new Date().toISOString(),
                rows: shipRows,
              })
            );
            setAvailableDrafts((prev) => ({ ...prev, [shipRef]: true }));
          } catch (e) {
            console.warn('Failed to save draft to localStorage:', e);
          }
        }

        setConflictModal({
          isOpen: true,
          shipRef,
          shipRows,
          freshRows: null,
          errMsg,
          opId: editingShipmentOpIdsRef.current[shipRef] || shipRows[0]?._operationId,
          conflictType: 'LOCKED_BY_OTHER',
          lockerName: '',
        });
      } else {
        setShipmentErrors((prev) => ({ ...prev, [shipRef]: errMsg }));
        notify(errMsg, 'error');
      }
    } finally {
      setSavingShipments((prev) => ({ ...prev, [shipRef]: false }));
    }
  };

  const handleRestoreDraft = (shipRef) => {
    try {
      const draftKey = `ocean_draft_${shipRef}`;
      const savedRaw = localStorage.getItem(draftKey);
      if (!savedRaw) return;
      const parsed = JSON.parse(savedRaw);
      const draftRows = parsed.rows || [];
      if (draftRows.length === 0) return;

      if (isServerSide) {
        setServerPageRows((prev) =>
          prev.map((r) => {
            const match = draftRows.find(
              (dr) =>
                (dr._rowId && dr._rowId === r._rowId) ||
                (dr._containerId && dr._containerId === r._containerId) ||
                (dr.cntr && r.cntr && dr.cntr === r.cntr)
            );
            return match ? { ...r, ...match } : r;
          })
        );
      }
      if (onRestoreShipment) {
        onRestoreShipment(currentDir, shipRef, draftRows);
      }
      notify(
        lang === 'ar'
          ? 'تم استرجاع المسودة المحفوظة بنجاح إلى حقول الشحنة!'
          : 'Saved draft restored successfully into shipment fields!',
        'success'
      );
      setAvailableDrafts((prev) => {
        const next = { ...prev };
        delete next[shipRef];
        return next;
      });
    } catch (e) {
      console.error('Failed to restore draft:', e);
      notify(lang === 'ar' ? 'تعذر استرجاع المسودة' : 'Failed to restore draft', 'error');
    }
  };

  const handleDiscardDraft = (shipRef) => {
    try {
      localStorage.removeItem(`ocean_draft_${shipRef}`);
      setAvailableDrafts((prev) => {
        const next = { ...prev };
        delete next[shipRef];
        return next;
      });
      notify(
        lang === 'ar' ? 'تم تجاهل المسودة وحذفها بنجاح' : 'Draft discarded successfully',
        'info'
      );
    } catch (e) {
      console.error('Failed to discard draft:', e);
    }
  };

  const handleRetryLockAndSave = async () => {
    const { shipRef, shipRows, opId } = conflictModal;
    if (!shipRef || !shipRows) return;
    setIsRetryingSave(true);
    try {
      if (opId) {
        await lockOperation(opId);
        editingShipmentOpIdsRef.current[shipRef] = opId;
      }
      setConflictModal((prev) => ({ ...prev, isOpen: false }));
      notify(
        lang === 'ar' ? 'تم تجديد القفل بنجاح، جاري الحفظ...' : 'Lock renewed successfully, saving...',
        'info'
      );
      await handleSaveShipmentAction(shipRef, shipRows);
    } catch (err) {
      const errMsg = extractErrorMessage(err);
      notify(
        lang === 'ar'
          ? `تعذر تجديد القفل: ${errMsg}`
          : `Could not renew lock: ${errMsg}`,
        'error'
      );
    } finally {
      setIsRetryingSave(false);
    }
  };

  const copyShipmentRowsToClipboard = async (shipRows, shipRef, dir = currentDir) => {
    try {
      if (!shipRows || shipRows.length === 0) return false;

      const activeCols = (COLS[dir] || COLS.Import || []).filter(
        (c) => !['actions', 'sel', 'opEntered'].includes(c.k)
      );

      const headers = activeCols.map((c) => (lang === 'ar' ? (c.ar || c.h) : c.h));

      const getCellVal = (row, col) => {
        if (col.k === 'updates') {
          const rawUpdates = Array.isArray(row.updates) ? row.updates : [];
          const containerUpdates = rawUpdates.filter(
            (up) => !up.details || (!up.details.startsWith('Export container updated') && !up.details.startsWith('Import container updated'))
          );
          if (containerUpdates.length === 0) return '';
          if (containerUpdates.length === 1) {
            const u = containerUpdates[0];
            const text = (u.details || '').replace(/[\r\n\t]+/g, ' ').trim();
            const by = u.createdByName ? ` (${u.createdByName})` : '';
            return `${text}${by}`;
          }
          return containerUpdates
            .map((u) => {
              const text = (u.details || '').replace(/[\r\n\t]+/g, ' ').trim();
              const by = u.createdByName ? ` (${u.createdByName})` : '';
              return `• ${text}${by}`;
            })
            .filter(Boolean)
            .join('\n');
        }

        let val = row[col.k];
        if (col.k === 'bl' && !val && row.booking) val = row.booking;
        if (col.k === 'reopenReason' && !val && row.reopenReason) val = row.reopenReason;
        if (col.k === 'reopenedAt' && !val) val = row.reopenedAt || (row.reopenedAtUtc ? String(row.reopenedAtUtc).slice(0, 10) : '');
        if (col.t === 'date' && val) return String(val).slice(0, 10);
        if (val === null || val === undefined) return '';
        return String(val).replace(/[\r\n\t]+/g, ' ').trim();
      };

      const colMergeInfo = activeCols.map((col) => {
        const distinctVals = new Set(shipRows.map((r) => getCellVal(r, col)));
        const hasMultipleDifferentValues = distinctVals.size > 1;
        const isMergedColForExcel = col.canUnmerge
          ? (mergedCols[`${shipRef}_${col.k}`] === true)
          : (col.uniq === true);
        const shouldMerge = shipRows.length > 1 && isMergedColForExcel && !hasMultipleDifferentValues;

        return {
          col,
          shouldMerge,
          val: getCellVal(shipRows[0], col),
        };
      });

      const escapeTsvCell = (val) => {
        const str = String(val ?? '');
        if (str.includes('\t') || str.includes('\n') || str.includes('\r') || str.includes('"')) {
          return `"${str.replace(/"/g, '""')}"`;
        }
        return str;
      };

      const escapeHtmlCell = (val) => {
        const str = String(val ?? '')
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;');
        return str.replace(/\r?\n/g, '<br style="mso-data-placement:same-cell;"/>');
      };

      const tsvContent = [
        headers.map(escapeTsvCell).join('\t'),
        ...shipRows.map((row) =>
          activeCols.map((c) => escapeTsvCell(getCellVal(row, c))).join('\t')
        ),
      ].join('\r\n');

      const htmlHeaderRow = `<tr>${activeCols.map((c) => {
        const title = lang === 'ar' ? (c.ar || c.h) : c.h;
        const sub = lang === 'ar' ? c.h : (c.ar || '');
        return `<th style="background-color:#0284c7;color:#ffffff;font-weight:bold;text-align:center;border:1px solid #0369a1;padding:8px 6px;font-family:Calibri,Segoe UI,sans-serif;font-size:11pt;">${escapeHtmlCell(title)}${sub ? `<br/><span style="font-size:8pt;font-weight:normal;opacity:0.85;">${escapeHtmlCell(sub)}</span>` : ''}</th>`;
      }).join('')}</tr>`;

      const htmlBodyRows = shipRows.map((row, rIdx) => {
        const isFirstRow = rIdx === 0;
        const cellsHtml = colMergeInfo
          .map((info) => {
            const { col, shouldMerge } = info;
            if (shouldMerge) {
              if (!isFirstRow) return null;
              const val = info.val;
              return `<td rowspan="${shipRows.length}" style="vertical-align:middle;text-align:center;border:1px solid #cbd5e1;padding:8px;font-family:Calibri,Segoe UI,sans-serif;font-size:10pt;mso-number-format:'\\@';">${escapeHtmlCell(val)}</td>`;
            }

            const val = getCellVal(row, col);
            const isCenterCol = col.t === 'num' || col.t === 'date' || col.t === 'time' || col.k === 'cntr' || col.k === 'size';
            const align = isCenterCol ? 'center' : 'start';
            return `<td style="vertical-align:middle;text-align:${align};border:1px solid #cbd5e1;padding:6px 8px;font-family:Calibri,Segoe UI,sans-serif;font-size:10pt;mso-number-format:'\\@';">${escapeHtmlCell(val)}</td>`;
          })
          .filter(Boolean)
          .join('');

        return `<tr>${cellsHtml}</tr>`;
      }).join('');

      const htmlContent = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><!--[if gte mso 9]><xml><x:ExcelWorkbook><x:ExcelWorksheets><x:ExcelWorksheet><x:Name>Edits Backup</x:Name><x:WorksheetOptions><x:DisplayGridlines/></x:WorksheetOptions></x:ExcelWorksheet></x:ExcelWorksheets></x:ExcelWorkbook></xml><![endif]--></head><body><table border="1" style="border-collapse:collapse;font-family:Calibri,Segoe UI,sans-serif;font-size:10pt;"><thead>${htmlHeaderRow}</thead><tbody>${htmlBodyRows}</tbody></table></body></html>`;

      if (navigator.clipboard && window.ClipboardItem) {
        try {
          const blobHtml = new Blob([htmlContent], { type: 'text/html' });
          const blobText = new Blob([tsvContent], { type: 'text/plain' });
          await navigator.clipboard.write([
            new ClipboardItem({
              'text/plain': blobText,
              'text/html': blobHtml,
            }),
          ]);
        } catch {
          await navigator.clipboard.writeText(tsvContent);
        }
      } else {
        await navigator.clipboard.writeText(tsvContent);
      }

      notify(
        lang === 'ar'
          ? 'تم نسخ البيانات كجدول إكسل مع دمج الخلايا بدقة! افتح شيت إكسل واضغط (Ctrl + V).'
          : 'Data copied as Excel table with merged cells! Open Excel and press (Ctrl + V).',
        'success'
      );
      return true;
    } catch (e) {
      console.error('Clipboard copy error:', e);
      notify(lang === 'ar' ? 'تعذر النسخ إلى الحافظة' : 'Could not copy to clipboard', 'warning');
      return false;
    }
  };

  const handleCopyConflictData = async () => {
    const { shipRows, shipRef } = conflictModal;
    await copyShipmentRowsToClipboard(shipRows, shipRef, currentDir);
  };

  const handleDiscardConflictAndRefresh = () => {
    const { shipRef, shipRows, errMsg, opId, freshRows, conflictType, lockerName: modalLocker } = conflictModal;
    setConflictModal((prev) => ({ ...prev, isOpen: false }));

    if (!shipRef) return;

    // Extract the locker name from error message if available
    let lockerName = modalLocker || '';
    if (!lockerName && errMsg) {
      const matchBy = errMsg.match(/locked by ([^.]+)/i) || errMsg.match(/بواسطة \(([^)]+)\)/);
      if (matchBy && matchBy[1]) {
        lockerName = matchBy[1].trim();
      }
    }
    if (!lockerName && shipRows && shipRows[0]?._lockedByName) {
      lockerName = shipRows[0]._lockedByName;
    }
    if (!lockerName) lockerName = lang === 'ar' ? 'مستخدم آخر' : 'another user';

    // 1. Instantly exit edit mode locally
    delete editingShipmentOpIdsRef.current[shipRef];
    setEditingShipments((prev) => {
      const next = { ...prev };
      delete next[shipRef];
      return next;
    });
    setShipmentErrors((prev) => {
      const next = { ...prev };
      delete next[shipRef];
      return next;
    });
    setShipmentSnapshots((prev) => {
      const next = { ...prev };
      delete next[shipRef];
      return next;
    });

    // 2. If fresh rows from server are available (colleague modified or holds lock), render them!
    if (freshRows && freshRows.length > 0) {
      updateOperationRowsInTable(opId, shipRef, freshRows);
    } else {
      const snapshot = shipmentSnapshots[shipRef];
      if (snapshot && onRestoreShipment) {
        onRestoreShipment(currentDir, shipRef, snapshot);
      }
    }

    // 3. Update the lock badge in-place in memory if locked by another user
    if (conflictType === 'LOCKED_BY_OTHER') {
      const nowUtc = new Date().toISOString();
      if (shipRows) {
        shipRows.forEach((r) => {
          r._lockedByName = lockerName;
          r._lockedByUserId = 'other_user_locked';
          r._lockedAtUtc = nowUtc;
        });
      }

      if (isServerSide) {
        setServerPageRows((prev) =>
          prev.map((r) =>
            (r._operationId === opId || r._ref === shipRef)
              ? {
                ...r,
                _lockedByName: lockerName,
                _lockedByUserId: 'other_user_locked',
                _lockedAtUtc: nowUtc,
              }
              : r
          )
        );
      }
    }
  };

  // Toggleable Merge state for canUnmerge columns (defaults to unmerged per container by default)
  const [mergedCols, setMergedCols] = useState({});

  // Auto-focus and scroll to edited or created row after save/refresh
  const pendingScrollRef = useRef(null);
  const [highlightedShipRef, setHighlightedShipRef] = useState(null);

  const isShipmentMatch = (shipRows, target) => {
    if (!target || !shipRows || shipRows.length === 0) return false;
    const t = String(target).trim().toLowerCase();
    const tClean = t.startsWith('ops-') ? t.slice(4) : t;

    return shipRows.some((r) => {
      const ref = (r._ref || '').toLowerCase();
      const shipNo = (r.shipNo || '').toLowerCase();
      const opId = (r._operationId || '').toLowerCase();
      const bl = (r.bl || '').trim().toLowerCase();
      const booking = (r.booking || '').trim().toLowerCase();

      return (
        ref === t ||
        shipNo === t ||
        opId === t ||
        (opId && (opId.startsWith(tClean) || tClean.startsWith(opId.slice(0, 8)))) ||
        (ref && (ref.includes(tClean) || tClean.includes(ref.replace('ops-', '')))) ||
        (bl && bl === t) ||
        (booking && booking === t)
      );
    });
  };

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
  const canUploadReport = Boolean(
    user?.isSuperAdmin ||
    user?.role === 'SuperAdmin' ||
    user?.permissions?.includes('reports.upload')
  );
  const canCreate = Boolean(
    user?.isSuperAdmin ||
    user?.role === 'SuperAdmin' ||
    user?.permissions?.includes('operations.create')
  );
  // Temporary: Customs Suggestions tab is restricted to Super Admin only.
  const canViewCustomsSuggestions = Boolean(
    user?.isSuperAdmin ||
    user?.role === 'SuperAdmin' ||
    user?.roleName === 'Super Admin'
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
  const [viewDeletedDetailOp, setViewDeletedDetailOp] = useState(null);
  const [isLoadingDeletedDetail, setIsLoadingDeletedDetail] = useState(false);
  const deletedDetailsCacheRef = useRef({});

  const [viewDeliveredDetailOp, setViewDeliveredDetailOp] = useState(null);
  const [isLoadingDeliveredDetail, setIsLoadingDeliveredDetail] = useState(false);
  const deliveredDetailsCacheRef = useRef({});

  const handleOpenDeliveredDetails = async (op) => {
    if (!op) return;
    const opId = op.id || op._operationId;

    if (deliveredDetailsCacheRef.current[opId]) {
      setViewDeliveredDetailOp(deliveredDetailsCacheRef.current[opId]);
      return;
    }

    setViewDeliveredDetailOp(op);

    const hasFullDetails = op.containers?.some(
      (c) => c.driverName || c.transporterName || (c.updates && c.updates.length > 0)
    );
    if (hasFullDetails) {
      deliveredDetailsCacheRef.current[opId] = op;
      return;
    }

    setIsLoadingDeliveredDetail(true);
    try {
      const fullOp = await getOperationById(opId);
      if (fullOp) {
        const merged = {
          ...op,
          ...fullOp,
          deliveredByName: fullOp.deliveredByName || op.deliveredByName,
          deliveredAtUtc: fullOp.deliveredAtUtc || op.deliveredAtUtc,
        };
        deliveredDetailsCacheRef.current[opId] = merged;
        setViewDeliveredDetailOp(merged);
      }
    } catch (err) {
      console.warn('Failed to fetch delivered operation full details on demand:', err);
    } finally {
      setIsLoadingDeliveredDetail(false);
    }
  };

  const handleOpenDeletedDetails = async (op) => {
    if (!op) return;
    const opId = op.id || op._operationId;

    if (deletedDetailsCacheRef.current[opId]) {
      setViewDeletedDetailOp(deletedDetailsCacheRef.current[opId]);
      return;
    }

    setViewDeletedDetailOp(op);

    const hasFullDetails = op.containers?.some(
      (c) => c.driverName || c.transporterName || (c.updates && c.updates.length > 0)
    );
    if (hasFullDetails) {
      deletedDetailsCacheRef.current[opId] = op;
      return;
    }

    setIsLoadingDeletedDetail(true);
    try {
      const fullOp = await getOperationById(opId);
      if (fullOp) {
        const merged = {
          ...op,
          ...fullOp,
          deletedByName: fullOp.deletedByName || op.deletedByName,
          deletedAtUtc: fullOp.deletedAtUtc || op.deletedAtUtc,
        };
        deletedDetailsCacheRef.current[opId] = merged;
        setViewDeletedDetailOp(merged);
      }
    } catch (err) {
      console.warn('Failed to fetch deleted operation full details on demand:', err);
    } finally {
      setIsLoadingDeletedDetail(false);
    }
  };

  const openDeleteModal = (shipRef, shipRows) => {
    if (!shipRows || shipRows.length === 0) return;
    const firstRow = shipRows[0];
    const opId = firstRow._operationId;
    setDeleteTarget({
      shipRef,
      opId,
      shipNo: firstRow.shipNo || shipRef,
      blOrBooking: firstRow.bl || firstRow.booking || shipRef,
      client: firstRow.client,
      line: firstRow.line,
      containersCount: shipRows.length,
      dir: firstRow.operationType || currentDir,
      rows: shipRows,
    });
    setDeleteError('');
    setDeleteModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setIsSubmittingDelete(true);
    setDeleteError('');

    // 1. Optimistic instant removal from local table (0ms instant response)
    if (isServerSide) {
      setServerPageRows((prev) =>
        prev.filter(
          (r) =>
            (target.opId ? r._operationId !== target.opId : true) &&
            (target.shipRef ? r._ref !== target.shipRef && r.shipNo !== target.shipRef : true)
        )
      );
      setServerTotalCount((prev) => Math.max(0, prev - 1));
    }

    try {
      if (target.opId && onDeleteOperation) {
        await onDeleteOperation(target.opId);
      }
      setDeleteModalOpen(false);
      setDeleteTarget(null);
      clearTabPagesCache();

      // 2. Synchronize server page in background
      if (isServerSide) {
        fetchServerPage(page, searchTerm, filters, currentDir);
      }
    } catch (err) {
      // On error, restore server page and keep modal open with error
      if (isServerSide) {
        fetchServerPage(page, searchTerm, filters, currentDir);
      }
      const errMsg = extractErrorMessage(err);
      setDeleteError(errMsg);
    } finally {
      setIsSubmittingDelete(false);
    }
  };

  // Reopen Modal State
  const [reopenModalOpen, setReopenModalOpen] = useState(false);
  const [reopenTarget, setReopenTarget] = useState(null);
  const [reopenReason, setReopenReason] = useState('');
  const [isSubmittingReopen, setIsSubmittingReopen] = useState(false);
  const [reopenError, setReopenError] = useState('');

  const openReopenModal = (shipRef, shipRows) => {
    if (!shipRows || shipRows.length === 0) return;
    const opId = shipRows[0]._operationId;
    setReopenTarget({
      shipRef,
      opId,
      shipmentNumber: shipRows[0].shipNo || shipRef,
      rows: shipRows,
    });
    setReopenReason('');
    setReopenError('');
    setReopenModalOpen(true);
  };

  const openReopenModalForOp = (op) => {
    if (!op) return;
    const isImport = op.operationType === 'Import' || op.operationType === 1;
    const refNum = isImport ? op.importDetails?.mblNumber : op.exportDetails?.bookingNumber;
    setReopenTarget({
      shipRef: op.shipmentNumber || refNum || op.id,
      opId: op.id,
      shipmentNumber: op.shipmentNumber || refNum || op.id,
      rows: [],
    });
    setReopenReason('');
    setReopenError('');
    setReopenModalOpen(true);
  };

  const handleConfirmReopen = async () => {
    if (!reopenReason.trim()) {
      setReopenError(lang === 'ar' ? 'سبب إعادة فتح الشحنة إجباري' : 'Reopen reason is required');
      return;
    }
    if (!reopenTarget?.opId) return;

    setIsSubmittingReopen(true);
    setReopenError('');
    try {
      if (onReopenOperation) {
        await onReopenOperation(reopenTarget.opId, reopenReason.trim());
      }
      setReopenModalOpen(false);
      setReopenTarget(null);
      setReopenReason('');
      clearTabPagesCache();
      fetchServerPage(page, debouncedSearchTerm, filters, currentDir);
      if (onRefreshDelivered) {
        onRefreshDelivered(true);
      }
    } catch (err) {
      const errMsg = extractErrorMessage(err) || 'Failed to reopen operation';
      setReopenError(errMsg);
    } finally {
      setIsSubmittingReopen(false);
    }
  };

  const handleStatusToggle = async (targetRefOrOpId, newStatus) => {
    setStatusMenuOpenRef(null);

    // 1. Optimistic instant update in DataEntryTab (0ms instant response)
    if (isServerSide) {
      if (newStatus === 'Delivered') {
        // Active Import/Export table only displays active operations, remove delivered operation immediately
        setServerPageRows((prev) =>
          prev.filter(
            (r) =>
              r._operationId !== targetRefOrOpId &&
              r._ref !== targetRefOrOpId &&
              r.shipNo !== targetRefOrOpId
          )
        );
        setServerTotalCount((prev) => Math.max(0, prev - 1));
      } else {
        setServerPageRows((prev) =>
          prev.map((r) =>
            r._operationId === targetRefOrOpId ||
              r._ref === targetRefOrOpId ||
              r.shipNo === targetRefOrOpId
              ? { ...r, status: newStatus }
              : r
          )
        );
      }
    }

    // 2. Trigger parent handler to call backend API
    try {
      clearTabPagesCache();
      if (onToggleStatus) {
        await onToggleStatus(currentDir, targetRefOrOpId, newStatus);
      }
      // 3. Silently synchronize page in background
      if (isServerSide) {
        fetchServerPage(page, searchTerm, filters, currentDir);
      }
    } catch (err) {
      // Revert if API failed
      if (isServerSide) {
        fetchServerPage(page, searchTerm, filters, currentDir);
      }
    }
  };

  // Updates Modal State (Append-Only)
  const [updatesModalOpen, setUpdatesModalOpen] = useState(false);
  const [activeUpdateRow, setActiveUpdateRow] = useState(null);
  const [newUpdateText, setNewUpdateText] = useState('');
  const [isSubmittingUpdate, setIsSubmittingUpdate] = useState(false);

  // Active Shipment Read-Only Details + Editable Updates Slide-Over Drawer State
  const [activeDetailDrawer, setActiveDetailDrawer] = useState(null);
  const [drawerUpdateText, setDrawerUpdateText] = useState('');
  const [isSubmittingDrawerUpdate, setIsSubmittingDrawerUpdate] = useState(false);
  const [drawerFocusTarget, setDrawerFocusTarget] = useState(null);
  const [drawerCopied, setDrawerCopied] = useState(false);
  const drawerCopyTimerRef = useRef(null);
  const drawerUpdateInputRef = useRef(null);
  const drawerUpdatesSectionRef = useRef(null);
  const drawerCntrBtnRefs = useRef([]);

  useEffect(() => {
    return () => {
      if (drawerCopyTimerRef.current) clearTimeout(drawerCopyTimerRef.current);
    };
  }, []);

  const openUpdatesModal = (row, shipRef) => {
    setActiveUpdateRow({ row, shipRef });
    setNewUpdateText('');
    setUpdatesModalOpen(true);
  };

  const openActiveDetailDrawer = (shipRef, shipRows, clickedRow = null, isShipmentLevelClick = false) => {
    if (isDeliveredTab || currentDir === 'Deleted') return;
    if (editingShipments[shipRef] || savingShipments[shipRef]) return;
    if (!shipRows || shipRows.length === 0) return;

    const initialRowId =
      shipRows.length === 1
        ? shipRows[0]._rowId
        : !isShipmentLevelClick && clickedRow?._rowId
          ? clickedRow._rowId
          : null;

    setDrawerUpdateText('');
    setDrawerCopied(false);
    setActiveDetailDrawer({
      shipRef,
      dir: currentDir,
      selectedRowId: initialRowId,
      rowsSnapshot: shipRows,
    });
  };

  const closeActiveDetailDrawer = useCallback(() => {
    setActiveDetailDrawer(null);
    setDrawerUpdateText('');
    setDrawerFocusTarget(null);
    setDrawerCopied(false);
  }, []);

  // Auto-scroll and apply clear visual + keyboard focus on open or container selection
  useEffect(() => {
    if (!activeDetailDrawer) return;
    let clearTimerId = null;
    const scrollAndFocus = () => {
      if (activeDetailDrawer.selectedRowId) {
        const inp = drawerUpdateInputRef.current;
        if (inp && !inp.disabled) {
          inp.scrollIntoView({ behavior: 'smooth', block: 'center' });
          inp.focus({ preventScroll: true });
          setDrawerFocusTarget('input');
        }
      } else if ((activeDetailDrawer.rowsSnapshot?.length || 0) > 1) {
        const sec = drawerUpdatesSectionRef.current;
        if (sec) {
          sec.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        const firstBtn = drawerCntrBtnRefs.current[0];
        if (firstBtn) {
          firstBtn.focus({ preventScroll: true });
        }
        setDrawerFocusTarget('selector');
      }
      if (clearTimerId) clearTimeout(clearTimerId);
      clearTimerId = setTimeout(() => setDrawerFocusTarget(null), 1400);
    };
    const rafId = requestAnimationFrame(() => setTimeout(scrollAndFocus, 20));
    const timerId = setTimeout(scrollAndFocus, 160);
    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(timerId);
      if (clearTimerId) clearTimeout(clearTimerId);
    };
  }, [activeDetailDrawer?.shipRef, activeDetailDrawer?.selectedRowId, activeDetailDrawer?.rowsSnapshot?.length]);

  const persistContainerUpdate = async ({ targetRow, allRows, dir, text }) => {
    const containerId = targetRow._containerId;
    const partnerRow = targetRow._pairId
      ? allRows.find(
          (r) =>
            r._pairId === targetRow._pairId &&
            r._rowId !== targetRow._rowId &&
            r._containerId !== targetRow._containerId
        )
      : null;

    const isDummyOrDraft =
      !containerId ||
      String(containerId).includes('dummy') ||
      !targetRow._operationId ||
      String(targetRow._operationId).startsWith('DRAFT_');

    if (isDummyOrDraft) {
      throw new Error(
        lang === 'ar'
          ? 'يجب حفظ الشحنة في قاعدة البيانات أولاً قبل إضافة تحديثات على الحاوية.'
          : 'Please save the shipment to the database first before adding container updates.'
      );
    }

    const createdUpdate = await addContainerUpdate(containerId, text);

    let partnerCreatedUpdate = null;
    if (partnerRow?._containerId && !String(partnerRow._containerId).includes('dummy')) {
      try {
        partnerCreatedUpdate = await addContainerUpdate(partnerRow._containerId, text);
      } catch (partnerErr) {
        console.warn('Could not add update to partner container:', partnerErr);
      }
    }

    const buildUpdateObj = (res, cId) => ({
      id: res?.id || `local_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      operationContainerId: cId,
      details: res?.details || text,
      createdAtUtc: res?.createdAtUtc || new Date().toISOString(),
      createdByName: res?.createdByName || currentUserName,
    });

    const newObj = buildUpdateObj(createdUpdate, containerId);
    const updatedList = [newObj, ...(targetRow.updates || [])];
    onUpdateCell && onUpdateCell(dir, targetRow._rowId, 'updates', updatedList);

    let partnerUpdatedList = null;
    if (partnerRow) {
      const partnerObj = partnerCreatedUpdate
        ? buildUpdateObj(partnerCreatedUpdate, partnerRow._containerId)
        : newObj;
      partnerUpdatedList = [partnerObj, ...(partnerRow.updates || [])];
      onUpdateCell && onUpdateCell(dir, partnerRow._rowId, 'updates', partnerUpdatedList);
    }

    return { updatedList, partnerRow, partnerUpdatedList };
  };

  const handleAddUpdate = async () => {
    if (!newUpdateText.trim() || !activeUpdateRow) return;
    const text = newUpdateText.trim();
    const targetRow = activeUpdateRow.row;
    const currentList = isServerSide
      ? serverPageRows
      : currentDir === 'Export'
        ? activeExportRows
        : activeImportRows;

    setIsSubmittingUpdate(true);
    try {
      const { updatedList } = await persistContainerUpdate({
        targetRow,
        allRows: currentList,
        dir: currentDir,
        text,
      });

      setActiveUpdateRow((prev) => ({
        ...prev,
        row: {
          ...prev.row,
          updates: updatedList,
        },
      }));

      setNewUpdateText('');
    } catch (err) {
      console.error('Failed to add container update to server:', err);
      const errMsg = extractErrorMessage(err) || err?.message;
      notify(
        errMsg ||
          (lang === 'ar'
            ? 'تعذر حفظ التحديث في قاعدة البيانات. برجاء المحاولة مرة أخرى.'
            : 'Failed to save update to database. Please try again.'),
        'error'
      );
    } finally {
      setIsSubmittingUpdate(false);
    }
  };

  const handleDrawerAddUpdate = async () => {
    if (!drawerUpdateText.trim() || !activeDetailDrawer?.selectedRowId) return;
    const text = drawerUpdateText.trim();
    const drawerDir = activeDetailDrawer.dir || currentDir;
    const sourceList = isServerSide
      ? serverPageRows
      : drawerDir === 'Export'
        ? activeExportRows
        : activeImportRows;
    const liveShipRows = sourceList.filter((r) => r._ref === activeDetailDrawer.shipRef);
    const drawerRows = liveShipRows.length > 0 ? liveShipRows : activeDetailDrawer.rowsSnapshot || [];
    const targetRow = drawerRows.find((r) => r._rowId === activeDetailDrawer.selectedRowId);
    if (!targetRow) return;

    setIsSubmittingDrawerUpdate(true);
    try {
      const { updatedList, partnerRow, partnerUpdatedList } = await persistContainerUpdate({
        targetRow,
        allRows: drawerRows,
        dir: drawerDir,
        text,
      });

      setActiveDetailDrawer((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          rowsSnapshot: (prev.rowsSnapshot || []).map((r) => {
            if (r._rowId === targetRow._rowId) return { ...r, updates: updatedList };
            if (partnerRow && r._rowId === partnerRow._rowId) return { ...r, updates: partnerUpdatedList };
            return r;
          }),
        };
      });

      setDrawerUpdateText('');
      requestAnimationFrame(() => {
        if (drawerUpdateInputRef.current && !drawerUpdateInputRef.current.disabled) {
          drawerUpdateInputRef.current.focus();
        }
      });
    } catch (err) {
      console.error('Failed to add container update from drawer:', err);
      const errMsg = extractErrorMessage(err) || err?.message;
      notify(
        errMsg ||
          (lang === 'ar'
            ? 'تعذر حفظ التحديث في قاعدة البيانات. برجاء المحاولة مرة أخرى.'
            : 'Failed to save update to database. Please try again.'),
        'error'
      );
    } finally {
      setIsSubmittingDrawerUpdate(false);
    }
  };

  // Status History Drawer State & Fetcher
  const [statusHistoryOpen, setStatusHistoryOpen] = useState(false);
  const [statusHistoryTarget, setStatusHistoryTarget] = useState(null);
  const [statusHistoryList, setStatusHistoryList] = useState([]);
  const [isLoadingStatusHistory, setIsLoadingStatusHistory] = useState(false);

  // Close active details drawer on Escape (unless Status History or Email/Excel modal is open on top)
  useEffect(() => {
    if (!activeDetailDrawer) return;
    const handleEsc = (e) => {
      if (e.key === 'Escape' && !statusHistoryOpen && !isExternalModalOpen) {
        closeActiveDetailDrawer();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [activeDetailDrawer, statusHistoryOpen, isExternalModalOpen, closeActiveDetailDrawer]);

  const openStatusHistoryModal = async (shipRef, shipRows) => {
    if (!shipRows || shipRows.length === 0) return;
    const firstRow = shipRows[0];
    setStatusHistoryTarget({ shipRef, row: firstRow, rows: shipRows });
    setIsLoadingStatusHistory(true);
    setStatusHistoryOpen(true);

    const resolveUserName = (rawVal, defaultFallback = '') => {
      if (!rawVal) return defaultFallback || currentUserName;
      const str = String(rawVal).trim();
      const isGuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str);
      if (!isGuid) return str;

      // Check current user ID match
      const myId = user?.id || user?.userId || user?.sub || user?.profileId;
      if (myId && String(myId).toLowerCase() === str.toLowerCase()) {
        return currentUserName;
      }

      // Check operation creator
      if (firstRow?._createdByName && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(firstRow._createdByName)) {
        return firstRow._createdByName;
      }

      if (firstRow?.oper && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(firstRow.oper)) {
        return firstRow.oper;
      }

      if (defaultFallback && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(defaultFallback)) {
        return defaultFallback;
      }

      return currentUserName || 'Operations Team';
    };

    const events = [];

    // 1. Current / Delivered event
    if (firstRow.deliveredAtUtc || firstRow.deliveredAt || firstRow.status === 'Delivered') {
      events.push({
        id: 'delivered',
        type: 'Delivered',
        status: 'Delivered',
        title: lang === 'ar' ? 'تم التسليم (Delivered)' : 'Marked as Delivered',
        userName: resolveUserName(firstRow.deliveredByName || firstRow.deliveredBy, firstRow._createdByName),
        timestamp: firstRow.deliveredAtUtc || firstRow.deliveredAt,
        color: 'emerald',
      });
    }

    // 2. Reopened event if exists
    if (firstRow.reopenedAtUtc || firstRow.reopenedAt || firstRow.reopenReason) {
      events.push({
        id: 'reopened',
        type: 'Reopened',
        status: 'Open',
        title: lang === 'ar' ? 'إعادة فتح العملية (Reopened to Open)' : 'Reopened to Open',
        userName: resolveUserName(firstRow.reopenedByName || firstRow.reopenedBy, firstRow._createdByName),
        timestamp: firstRow.reopenedAtUtc || firstRow.reopenedAt,
        reason: firstRow.reopenReason,
        color: 'amber',
      });
    }

    // 3. Created event
    events.push({
      id: 'created',
      type: 'Created',
      status: 'Open',
      title: lang === 'ar' ? 'إنشاء العملية (Created)' : 'Operation Created',
      userName: resolveUserName(firstRow._createdByName || firstRow.createdByName, firstRow.oper),
      timestamp: firstRow._createdAtUtc || firstRow.createdAtUtc,
      color: 'sky',
    });

    try {
      const opId = firstRow._operationId || firstRow.id;
      if (opId && !String(opId).includes('dummy') && !String(opId).startsWith('imp_') && !String(opId).startsWith('exp_')) {
        const audits = await getOperationStatusAudits(opId);
        if (Array.isArray(audits) && audits.length > 0) {
          const auditEvents = audits.map((a, idx) => ({
            id: a.id || `audit_${idx}`,
            type: a.afterStatus === 'Delivered' ? 'Delivered' : (a.afterStatus === 'Open' && a.beforeStatus === 'Delivered' ? 'Reopened' : 'StatusChange'),
            status: a.afterStatus,
            beforeStatus: a.beforeStatus,
            title: a.afterStatus === 'Delivered'
              ? (lang === 'ar' ? 'تم التسليم (Delivered)' : 'Marked as Delivered')
              : (a.afterStatus === 'Open' && a.beforeStatus === 'Delivered'
                ? (lang === 'ar' ? 'إعادة فتح العملية (Reopened to Open)' : 'Reopened to Open')
                : (lang === 'ar' ? `تغيير الحالة إلى ${a.afterStatus}` : `Status changed to ${a.afterStatus}`)),
            userName: resolveUserName(a.userName || a.userId, firstRow._createdByName),
            timestamp: a.atUtc,
            reason: a.reason || (a.afterStatus === 'Open' ? firstRow.reopenReason : null),
            color: a.afterStatus === 'Delivered' ? 'emerald' : 'amber',
          }));

          const hasCreated = auditEvents.some((e) => e.type === 'Created');
          if (!hasCreated) {
            const cr = events.find((e) => e.type === 'Created');
            if (cr) auditEvents.push(cr);
          }
          auditEvents.sort((a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0));
          setStatusHistoryList(auditEvents);
          setIsLoadingStatusHistory(false);
          return;
        }
      }
    } catch (err) {
      console.warn('Could not fetch backend audit logs, using row events:', err);
    }

    events.sort((a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0));
    setStatusHistoryList(events);
    setIsLoadingStatusHistory(false);
  };

  // Helper to open Status History modal for a raw Operation object (from Delivered or Deleted archives)
  const openStatusHistoryForOp = (op) => {
    if (!op) return;
    const isImport = op.operationType === 'Import' || op.operationType === 1;
    const refNum = isImport ? op.importDetails?.mblNumber : op.exportDetails?.bookingNumber;
    const fakeRow = {
      _operationId: op.id,
      id: op.id,
      shipNo: op.shipmentNumber,
      client: op.clientName,
      status: op.status || (currentDir === 'Deleted' ? 'Deleted' : 'Delivered'),
      deliveredAtUtc: op.deliveredAtUtc,
      deliveredByName: op.deliveredByName,
      reopenedAtUtc: op.reopenedAtUtc,
      reopenedByName: op.reopenedByName,
      reopenReason: op.reopenReason,
      createdAtUtc: op.createdAtUtc,
      _createdAtUtc: op.createdAtUtc,
      _createdByName: op.createdByName,
      oper: op.createdByName,
    };
    openStatusHistoryModal(op.shipmentNumber || refNum || op.id, [fakeRow]);
  };

  // Unified tab switcher that resets active search term when switching views and enables 0ms instant switch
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

  const toggleSelectOp = (shipRef) => {
    setSelectedOps((prev) => {
      const next = new Set(prev);
      if (next.has(shipRef)) next.delete(shipRef);
      else next.add(shipRef);
      return next;
    });
  };

  const toggleUnmerge = (shipRef, colKey) => {
    setMergedCols((prev) => ({
      ...prev,
      [`${shipRef}_${colKey}`]: !prev[`${shipRef}_${colKey}`],
    }));
  };

  const [pairPromptModal, setPairPromptModal] = useState(null);

  const handleMergePair = (shipRef, rowId1, rowId2) => {
    const pairId = `pair_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    const updater = (prev) => {
      const idx1 = prev.findIndex((r) => r._rowId === rowId1 || r._containerId === rowId1);
      const idx2 = prev.findIndex((r) => r._rowId === rowId2 || r._containerId === rowId2);
      if (idx1 === -1 || idx2 === -1) return prev;

      let list = [...prev];
      if (Math.abs(idx1 - idx2) > 1) {
        const [row2Item] = list.splice(idx2, 1);
        const newTargetIdx = idx2 < idx1 ? idx1 : idx1 + 1;
        list.splice(newTargetIdx, 0, row2Item);
      }

      const r1 = list.find((r) => r._rowId === rowId1 || r._containerId === rowId1);
      const r2 = list.find((r) => r._rowId === rowId2 || r._containerId === rowId2);
      if (!r1 || !r2) return prev;

      const sharedData = {};
      PAIR_MERGE_COLS.forEach((k) => {
        const v1 = r1[k];
        const v2 = r2[k];
        if (v1 !== undefined && v1 !== null && v1 !== '' && (!Array.isArray(v1) || v1.length > 0)) {
          sharedData[k] = v1;
        } else if (v2 !== undefined && v2 !== null && v2 !== '' && (!Array.isArray(v2) || v2.length > 0)) {
          sharedData[k] = v2;
        } else {
          sharedData[k] = v1 ?? '';
        }
      });

      ['carId', 'driverId', 'truckerId', 'transporterId'].forEach((idKey) => {
        sharedData[idKey] = r1[idKey] || r2[idKey] || null;
      });

      return list.map((r) => {
        if (r._rowId === rowId1 || r._containerId === rowId1 || r._rowId === rowId2 || r._containerId === rowId2) {
          return {
            ...r,
            ...sharedData,
            _pairId: pairId,
            _unpaired: false,
          };
        }
        return r;
      });
    };

    if (isServerSide) {
      setServerPageRows(updater);
    }
    setEditingShipments((prev) => ({ ...prev, [shipRef]: true }));

    try {
      const saved = JSON.parse(localStorage.getItem('ocean_container_pairs') || '{}');
      saved[rowId1] = pairId;
      saved[rowId2] = pairId;
      localStorage.setItem('ocean_container_pairs', JSON.stringify(saved));
    } catch (e) {}

    notify(
      lang === 'ar'
        ? 'تم دمج الحاويتين بنجاح على نفس الشاحنة (2×20\')'
        : '2x20\' containers merged successfully on the same truck',
      'success'
    );
  };

  const handleUnmergePair = (shipRef, pairId) => {
    if (!pairId) return;

    const unmergeUpdater = (prev) =>
      prev.map((r) => {
        if (r._pairId === pairId) {
          return {
            ...r,
            _pairId: null,
            _unpaired: true,
          };
        }
        return r;
      });

    if (isServerSide) {
      setServerPageRows(unmergeUpdater);
    }

    try {
      const saved = JSON.parse(localStorage.getItem('ocean_container_pairs') || '{}');
      Object.keys(saved).forEach((k) => {
        if (saved[k] === pairId) delete saved[k];
      });
      localStorage.setItem('ocean_container_pairs', JSON.stringify(saved));
    } catch (e) {}

    notify(
      lang === 'ar' ? 'تم فك دمج الحاويتين' : 'Containers unmerged',
      'info'
    );
  };

  const checkDuplicateCarOn20 = (carVal, rowId) => {
    const clean = String(carVal || '').trim();
    if (clean.length < 2) return;

    const currentRows = isServerSide ? serverPageRows : (currentDir === 'Export' ? activeExportRows : activeImportRows);
    const targetRow = currentRows.find((r) => r._rowId === rowId || r._containerId === rowId);
    if (!targetRow || !is20Container(targetRow.size) || targetRow._pairId) return;

    const shipRef = targetRow._ref;
    const shipRows = currentRows.filter((r) => r._ref === shipRef);

    const match = shipRows.find(
      (r) =>
        (r._rowId !== rowId && r._containerId !== rowId) &&
        is20Container(r.size) &&
        !r._pairId &&
        String(r.car || '').trim().toLowerCase() === clean.toLowerCase()
    );

    if (match) {
      setPairPromptModal({
        shipRef,
        row1: match,
        row2: targetRow,
        carNo: clean,
      });
    }
  };

  const handleMobChange = (enteredVal, rowId) => {
    if (onUpdateCell) {
      onUpdateCell(currentDir, rowId, 'mob', enteredVal);
    }
    if (lookups.drivers?.length > 0) {
      const clean = String(enteredVal).trim();
      const matched = lookups.drivers.find(
        (d) =>
          (d.mobileNumber && d.mobileNumber.trim() === clean) ||
          (d.driverNumber && d.driverNumber.trim() === clean) ||
          (clean.length >= 8 && d.mobileNumber && d.mobileNumber.includes(clean))
      );
      if (matched) {
        if (onUpdateCell) {
          onUpdateCell(currentDir, rowId, 'driver', matched.name);
          onUpdateCell(currentDir, rowId, 'driverId', matched.id);
        }
      }
    }
  };

  const handleCarChange = (enteredVal, rowId) => {
    if (onUpdateCell) {
      onUpdateCell(currentDir, rowId, 'car', enteredVal);
    }
    if (lookups.vehicles?.length > 0) {
      const clean = String(enteredVal).trim().toLowerCase();
      const matched = lookups.vehicles.find(
        (v) => v.carNumber && v.carNumber.trim().toLowerCase() === clean
      );
      if (onUpdateCell) {
        onUpdateCell(currentDir, rowId, 'carId', matched ? matched.id : null);
      }
    }
  };

  const handleDriverChange = (enteredVal, rowId) => {
    if (onUpdateCell) {
      onUpdateCell(currentDir, rowId, 'driver', enteredVal);
    }
    const clean = String(enteredVal || '').trim().toLowerCase();
    let matched = null;
    if (clean && lookups.drivers?.length > 0) {
      matched = lookups.drivers.find(
        (d) =>
          (d.name && d.name.trim().toLowerCase() === clean) ||
          (d.driverNumber && d.driverNumber.trim().toLowerCase() === clean)
      );
    }
    if (onUpdateCell) {
      onUpdateCell(currentDir, rowId, 'driverId', matched ? matched.id : null);
      if (matched?.mobileNumber) {
        onUpdateCell(currentDir, rowId, 'mob', matched.mobileNumber);
      }
    }
  };


  const handleMergedColChange = (shipRows, colKey, val) => {
    shipRows.forEach((row) => {
      onUpdateCell && onUpdateCell(currentDir, row._rowId, colKey, val);
    });
  };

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
  const groupedShipments = useMemo(() => {
    const map = new Map();
    rows.forEach((r, idx) => {
      const ref = r._ref || `OP-${r.bl || r.booking || idx}`;
      if (!map.has(ref)) {
        map.set(ref, []);
      }
      map.get(ref).push({ ...r, _originalIdx: idx });
    });
    return Array.from(map.values());
  }, [rows]);

  // Extract unique Creators (Created By) dynamically from all available operations and lookups
  const uniqueCreators = useMemo(() => {
    const set = new Set();
    const addName = (val) => {
      if (val && typeof val === 'string') {
        const trimmed = val.trim();
        // Ignore GUIDs or empty strings
        if (trimmed && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(trimmed)) {
          set.add(trimmed);
        }
      }
    };

    // 1. From entry (Import / Export)
    Object.values(entry || {}).forEach((dirRows) => {
      if (Array.isArray(dirRows)) {
        dirRows.forEach((r) => addName(r.oper || r.createdBy || r._createdByName || r.createdByName));
      }
    });

    // 2. From serverPageRows & serverPageOperations
    (serverPageRows || []).forEach((r) => addName(r.oper || r.createdBy || r._createdByName || r.createdByName));
    (serverPageOperations || []).forEach((op) => addName(op.createdByName || op.CreatedByName));

    // 3. From deliveredRows & deliveredOperations
    (deliveredRows || []).forEach((r) => addName(r.oper || r.createdBy || r._createdByName || r.createdByName));
    (deliveredOperations || []).forEach((op) => addName(op.createdByName || op.CreatedByName || op.oper || op.createdBy));

    // 4. From lookups (if available)
    if (Array.isArray(lookups?.users)) {
      lookups.users.forEach((u) => addName(u.fullName || u.name || u.userName));
    }

    if (filters.createdBy) {
      addName(filters.createdBy);
    }

    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [entry, serverPageRows, serverPageOperations, deliveredRows, deliveredOperations, lookups?.users, filters.createdBy]);

  // Extract unique Inactive By authors for the Inactive tab filter
  const uniqueInactiveAuthors = useMemo(() => {
    const set = new Set();
    const addName = (val) => {
      if (val && typeof val === 'string') {
        const trimmed = val.trim();
        if (trimmed && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(trimmed)) {
          set.add(trimmed);
        }
      }
    };

    (serverPageOperations || []).forEach((op) =>
      addName(op.deletedByName || op.DeletedByName || op.createdByName || op.CreatedByName)
    );
    (deletedOperations || []).forEach((op) =>
      addName(op.deletedByName || op.DeletedByName || op.createdByName || op.CreatedByName)
    );
    if (Array.isArray(lookups?.users)) {
      lookups.users.forEach((u) => addName(u.fullName || u.name || u.userName));
    }
    if (filters.createdBy) {
      addName(filters.createdBy);
    }

    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [serverPageOperations, deletedOperations, lookups?.users, filters.createdBy]);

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
  const filteredShipments = useMemo(() => {
    const q = searchTerm ? searchTerm.toLowerCase().trim() : '';

    return groupedShipments.filter((shipRows) => {
      // 1. Live text search across all identifier columns (Ctrl + K)
      if (q) {
        const matchesSearch = shipRows.some((r) => {
          const hay = [
            r.shipNo,
            r.cntr,
            r.bl,
            r.booking,
            r.client,
            r.cert,
            r.customs,
            r.line,
            r.driver,
            r.mob,
            r.car,
            r.dest,
            r.pod,
            r.pol,
            r.pow,
            r.terminal,
            r.terminalCode,
            r.trucker,
            r.status,
            r._ref,
            r.oper,
            r.createdBy,
            r._createdByName,
          ].filter(Boolean).join(' ').toLowerCase();
          return hay.includes(q);
        });
        if (!matchesSearch) return false;
      }

      // 2. Client Filter (ClientId or Client Name)
      if (filters.client) {
        const cTarget = filters.client.toLowerCase();
        const clientMatch = shipRows.some(
          (r) =>
            (r.clientId && r.clientId.toLowerCase() === cTarget) ||
            (r.client && r.client.toLowerCase() === cTarget)
        );
        if (!clientMatch) return false;
      }

      // 3. Shipping Line Filter
      if (filters.line) {
        const lTarget = filters.line.toLowerCase();
        const lineMatch = shipRows.some(
          (r) =>
            (r.shippingLineId && r.shippingLineId.toLowerCase() === lTarget) ||
            (r.line && r.line.toLowerCase() === lTarget)
        );
        if (!lineMatch) return false;
      }

      // 4. Port Filter (POL, POD, POW)
      if (filters.port) {
        const pTarget = filters.port.toLowerCase();
        const portMatch = shipRows.some(
          (r) =>
            (r.pol && r.pol.toLowerCase().includes(pTarget)) ||
            (r.pod && r.pod.toLowerCase().includes(pTarget)) ||
            (r.pow && r.pow.toLowerCase().includes(pTarget)) ||
            (r.portId && r.portId.toLowerCase() === pTarget)
        );
        if (!portMatch) return false;
      }

      // 5. Transporter Filter
      if (filters.transporter) {
        const tTarget = filters.transporter.toLowerCase();
        const truckerMatch = shipRows.some(
          (r) =>
            (r.truckerId && r.truckerId.toLowerCase() === tTarget) ||
            (r.trucker && r.trucker.toLowerCase() === tTarget)
        );
        if (!truckerMatch) return false;
      }

      // 6. Container Type Filter
      if (filters.containerType) {
        const targetType = normalizeContainerType(filters.containerType);
        const typeMatch = shipRows.some(
          (r) => normalizeContainerType(r.size) === targetType
        );
        if (!typeMatch) return false;
      }

      // 7. Destination Filter
      if (filters.destination) {
        const dTarget = filters.destination.toLowerCase();
        const destMatch = shipRows.some(
          (r) => r.dest && r.dest.toLowerCase().includes(dTarget)
        );
        if (!destMatch) return false;
      }

      // 8. Clearance Type Filter (CERT / BOSLA) - Export only
      if (currentDir === 'Export' && filters.clearanceType) {
        const clrTarget = filters.clearanceType.toUpperCase();
        const clrMatch = shipRows.some(
          (r) => (r.clrType || 'CERT').toUpperCase() === clrTarget
        );
        if (!clrMatch) return false;
      }

      // 9. Missing Docs Filter (Active missing doc = text is entered AND receive date is NOT entered yet)
      if (filters.missingDocs) {
        const isActivelyMissing = (r) => {
          const doc = String(r.missDoc || r.missingDocs || r.MissingDocs || '').trim().toLowerCase();
          const isDocEmpty = !doc || /^[-—_.\s]+$/.test(doc) || doc === 'none' || doc === 'لا يوجد' || doc === 'مكتمل' || doc === 'لايوجد' || doc === 'null' || doc === 'undefined';
          if (isDocEmpty) return false;
          // If a receive date is already recorded, the document was received and is NO LONGER missing
          const rcv = r.missRcv || r.missingDocsReceivedDate || r.MissingDocsReceivedDate;
          if (rcv && String(rcv).trim() && !/^[-—_.\s]+$/.test(String(rcv).trim())) {
            return false;
          }
          return true;
        };

        if (filters.missingDocs === 'yes') {
          const hasMissing = shipRows.some(isActivelyMissing);
          if (!hasMissing) return false;
        } else if (filters.missingDocs === 'no') {
          const allClean = shipRows.every((r) => !isActivelyMissing(r));
          if (!allClean) return false;
        }
      }

      // 10. Created By (المُدخل) Filter
      if (filters.createdBy) {
        const targetCreator = filters.createdBy.toLowerCase().trim();
        const creatorMatch = shipRows.some((r) => {
          const name = (r.oper || r.createdBy || r._createdByName || r.createdByName || '').toLowerCase().trim();
          return name === targetCreator || name.includes(targetCreator);
        });
        if (!creatorMatch) return false;
      }

      // 11. Customs (الجمارك / الساحات) Filter - Export only
      if (currentDir === 'Export' && filters.customs) {
        const targetCustoms = filters.customs.toLowerCase();
        const customsMatch = shipRows.some(
          (r) => r.customs && r.customs.toLowerCase().includes(targetCustoms)
        );
        if (!customsMatch) return false;
      }

      // 12. Status Filter (Open / Delivered)
      if (filters.status) {
        const targetStatus = filters.status.toLowerCase();
        const statusMatch = shipRows.some(
          (r) => r.status && r.status.toLowerCase() === targetStatus
        );
        if (!statusMatch) return false;
      }

      // 13. Date Range Filter (Supports Created Date, Req Date, Actual Arrival, Gate Out, Free Time, Cut Off, Delivered, Checkout, Invoices, Missing Docs)
      if (filters.dateFrom || filters.dateTo) {
        const from = filters.dateFrom ? filters.dateFrom.slice(0, 10) : null;
        const to = filters.dateTo ? filters.dateTo.slice(0, 10) : null;

        const dateMatch = shipRows.some((r) => {
          let rowDate = null;
          if (filters.dateType === 'created') rowDate = r.createdAt || r._createdAtUtc || r.created;
          else if (filters.dateType === 'reqDate') rowDate = r.reqDate;
          else if (filters.dateType === 'arrDate') rowDate = r.arrDate;
          else if (filters.dateType === 'gateOut') rowDate = r.gateOut;
          else if (filters.dateType === 'freeOrCut') rowDate = r.free || r.cut || r.freeOrCut || r.cutOff;
          else if (filters.dateType === 'delivered') rowDate = r.deliveredAtUtc || r.deliveredAt;
          else if (filters.dateType === 'checkout') rowDate = r.checkout;
          else if (filters.dateType === 'invRcv') rowDate = r.invRcv;
          else if (filters.dateType === 'missRcv') rowDate = r.missRcv;

          if (!rowDate) return false;

          let d = String(rowDate).slice(0, 10);
          if (String(rowDate).includes('T')) {
            const parsed = new Date(rowDate);
            if (!isNaN(parsed.getTime())) {
              const year = parsed.getFullYear();
              const month = String(parsed.getMonth() + 1).padStart(2, '0');
              const day = String(parsed.getDate()).padStart(2, '0');
              d = `${year}-${month}-${day}`;
            }
          } else if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) {
            const parsed = fixDate(rowDate);
            if (parsed) d = parsed;
          }

          if (from && d < from) return false;
          if (to && d > to) return false;
          return true;
        });

        if (!dateMatch) return false;
      }

      return true;
    });
  }, [groupedShipments, searchTerm, filters, currentDir]);

  // Flattened paginated rows with rowSpan metadata
  const totalShipments = isServerSide ? serverTotalCount : filteredShipments.length;

  const pagePairedDeduction = useMemo(() => {
    let count = 0;
    groupedShipments.forEach((shipRows) => {
      shipRows.forEach((r, rIdx) => {
        if (r._pairId && shipRows[rIdx - 1]?._pairId === r._pairId) {
          count++;
        }
      });
    });
    return count;
  }, [groupedShipments]);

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

  const handleEmailItClick = async () => {
    if (!onEmailIt) return;
    const selectedList = Array.from(selectedOps);

    // If user explicitly selected specific shipments via checkboxes, email those directly
    if (selectedList.length > 0) {
      onEmailIt(selectedList, rows);
      return;
    }

    // If no shipment is selected, fetch all active shipments for this section so the modal has all of them
    setIsEmailLoading(true);
    try {
      const isDelivered = currentDir === 'Delivered';
      const isDeleted = currentDir === 'Deleted';
      const effectiveOpType = isDelivered
        ? (filters.direction || undefined)
        : (isDeleted ? undefined : currentDir);

      const baseParams = {
        pageSize: 500,
        operationType: effectiveOpType,
        onlyActive: !isDelivered && !isDeleted,
        isDeleted: isDeleted ? true : undefined,
        status: isDelivered ? 'Delivered' : undefined,
        client: exportArchiveFilter(filters.client),
        line: exportArchiveFilter(filters.line),
        port: exportArchiveFilter(filters.port),
        transporter: exportArchiveFilter(filters.transporter),
        containerType: exportArchiveFilter(filters.containerType),
        destination: exportArchiveFilter(filters.destination),
        clearanceType: (effectiveOpType === 'Export' || currentDir === 'Export') ? (exportArchiveFilter(filters.clearanceType)) : undefined,
        missingDocs: exportArchiveFilter(filters.missingDocs),
        createdBy: exportArchiveFilter(filters.createdBy),
        customs: (effectiveOpType === 'Export' || currentDir === 'Export') ? (exportArchiveFilter(filters.customs)) : undefined,
        dateType: filters.dateType || undefined,
        dateFrom: exportArchiveFilter(filters.dateFrom),
        dateTo: exportArchiveFilter(filters.dateTo),
        ...activeRuleParams,
      };

      const res = await getPagedOperations({
        page: 1,
        ...baseParams,
      });

      let allItems = res && Array.isArray(res.items) ? [...res.items] : [];

      // If total items exceed 500 (multiple pages), automatically fetch remaining pages in parallel
      if (res && res.totalPages && res.totalPages > 1) {
        const remainingPages = [];
        for (let p = 2; p <= res.totalPages; p++) {
          remainingPages.push(p);
        }
        const remainingRes = await Promise.all(
          remainingPages.map((p) =>
            getPagedOperations({
              page: p,
              ...baseParams,
            })
          )
        );
        remainingRes.forEach((r) => {
          if (r && Array.isArray(r.items)) {
            allItems = allItems.concat(r.items);
          }
        });
      }

      if (allItems.length > 0) {
        const { entry: mapped } = mapBackendOperationsToFrontend(allItems);
        let targetDirRows;
        if (isDelivered) {
          if (filters.direction === 'Import') {
            targetDirRows = mapped.Import || [];
          } else if (filters.direction === 'Export') {
            targetDirRows = mapped.Export || [];
          } else {
            targetDirRows = [...(mapped.Import || []), ...(mapped.Export || [])];
          }
        } else {
          targetDirRows = mapped[currentDir] || [];
        }
        onEmailIt([], targetDirRows.length > 0 ? targetDirRows : rows);
      } else {
        onEmailIt([], rows);
      }
    } catch (err) {
      console.error('Failed to fetch all operations for email:', err);
      onEmailIt([], rows);
    } finally {
      setIsEmailLoading(false);
    }
  };

  const handleExportExcelClick = async () => {
    if (!onExportExcel) return;
    const selectedList = Array.from(selectedOps);

    // If user explicitly selected specific shipments via checkboxes, export those directly
    if (selectedList.length > 0) {
      if (isExecutiveMaritime && !user?.permissions?.includes('reports.download') && selectedList.length > 3) {
        notify(
          lang === 'ar'
            ? 'الحد الأقصى المسموح بتصديره لرتبتك هو 3 عمليات فقط. يرجى تحديد 3 عمليات كحد أقصى.'
            : 'Maximum allowed export for your role is 3 operations. Please select at most 3.',
          'warning'
        );
        return;
      }
      onExportExcel(selectedList, rows);
      return;
    }

    // If no shipment is selected, fetch all active shipments for this section so the modal has all of them
    setIsExportExcelLoading(true);
    try {
      const isDelivered = currentDir === 'Delivered';
      const isDeleted = currentDir === 'Deleted';
      const effectiveOpType = isDelivered
        ? (filters.direction || undefined)
        : (isDeleted ? undefined : currentDir);

      const baseParams = {
        pageSize: 500,
        operationType: effectiveOpType,
        onlyActive: !isDelivered && !isDeleted,
        isDeleted: isDeleted ? true : undefined,
        status: isDelivered ? 'Delivered' : undefined,
        client: exportArchiveFilter(filters.client),
        line: exportArchiveFilter(filters.line),
        port: exportArchiveFilter(filters.port),
        transporter: exportArchiveFilter(filters.transporter),
        containerType: exportArchiveFilter(filters.containerType),
        destination: exportArchiveFilter(filters.destination),
        clearanceType: (effectiveOpType === 'Export' || currentDir === 'Export') ? (exportArchiveFilter(filters.clearanceType)) : undefined,
        missingDocs: exportArchiveFilter(filters.missingDocs),
        createdBy: exportArchiveFilter(filters.createdBy),
        customs: (effectiveOpType === 'Export' || currentDir === 'Export') ? (exportArchiveFilter(filters.customs)) : undefined,
        dateType: filters.dateType || undefined,
        dateFrom: exportArchiveFilter(filters.dateFrom),
        dateTo: exportArchiveFilter(filters.dateTo),
        ...activeRuleParams,
      };

      const res = await getPagedOperations({
        page: 1,
        ...baseParams,
      });

      let allItems = res && Array.isArray(res.items) ? [...res.items] : [];

      // If total items exceed 500 (multiple pages), automatically fetch remaining pages in parallel
      if (res && res.totalPages && res.totalPages > 1) {
        const remainingPages = [];
        for (let p = 2; p <= res.totalPages; p++) {
          remainingPages.push(p);
        }
        const remainingRes = await Promise.all(
          remainingPages.map((p) =>
            getPagedOperations({
              page: p,
              ...baseParams,
            })
          )
        );
        remainingRes.forEach((r) => {
          if (r && Array.isArray(r.items)) {
            allItems = allItems.concat(r.items);
          }
        });
      }

      if (allItems.length > 0) {
        const { entry: mapped } = mapBackendOperationsToFrontend(allItems);
        let targetDirRows;
        if (isDelivered) {
          if (filters.direction === 'Import') {
            targetDirRows = mapped.Import || [];
          } else if (filters.direction === 'Export') {
            targetDirRows = mapped.Export || [];
          } else {
            targetDirRows = [...(mapped.Import || []), ...(mapped.Export || [])];
          }
        } else {
          targetDirRows = mapped[currentDir] || [];
        }
        onExportExcel([], targetDirRows.length > 0 ? targetDirRows : rows);
      } else {
        onExportExcel([], rows);
      }
    } catch (err) {
      console.error('Failed to fetch all operations for excel export:', err);
      onExportExcel([], rows);
    } finally {
      setIsExportExcelLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* 1. Compact New Operation Form (Only shown on active Import/Export tabs; hidden in Inactive and Delivered archives) */}
      {(currentDir === 'Import' || currentDir === 'Export') && (
        formOpen ? (
          <form
            onSubmit={handleFormSubmit}
            noValidate
            className={`opcard ${lang === 'ar' ? 'opcard-ar' : ''}`}
            dir={lang === 'ar' ? 'rtl' : 'ltr'}
          >
            <div className="ophead">
              <div>
                <span className="opref">OPS-2026-0185</span>
                <span className="text-xs text-slate-500 mx-2">
                  {currentDir === 'Import'
                    ? (lang === 'ar' ? 'عملية وارد جديدة · املأ البيانات المشتركة مرة واحدة' : 'New Import operation · fill the shared details once')
                    : (lang === 'ar' ? 'عملية صادر جديدة · املأ البيانات المشتركة مرة واحدة' : 'New Export operation · fill the shared details once')}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="ebtn text-xs cursor-pointer flex items-center gap-1 hover:bg-slate-100"
              >
                <ChevronUp size={14} />
                <span>{lang === 'ar' ? 'إخفاء النموذج' : 'Hide form'}</span>
              </button>
            </div>

            <div className={`opgrid ${lang === 'ar' ? 'opgrid-ar' : ''}`}>
              {currentDir === 'Export' ? (
                <>
                  {/* 1. Clearance Type (g1) */}
                  <div className={`opf g1 ${lang === 'ar' ? 'opf-ar' : ''}`}>
                    <label>{lang === 'ar' ? 'نوع الإفراج' : 'Clearance Type'} <i>{lang === 'ar' ? 'اختيار' : 'Text'}</i></label>
                    <select
                      value={newOp.clrType}
                      onChange={(e) => setNewOp({ ...newOp, clrType: e.target.value })}
                    >
                      <option value="CERT">CERT</option>
                      <option value="BOSLA">BOSLA</option>
                    </select>
                  </div>

                  {/* 2. BOOKING NO. (g1) */}
                  <div className={`opf g1 ${lang === 'ar' ? 'opf-ar' : ''}`}>
                    <label>{lang === 'ar' ? 'رقم البوكينج' : 'BOOKING NO.'} <i>{lang === 'ar' ? 'رقم / معرف' : 'Number / ID'}</i> *</label>
                    <input
                      type="text"
                      required
                      value={newOp.blOrBooking}
                      onChange={(e) => setNewOp({ ...newOp, blOrBooking: e.target.value })}
                      placeholder="BK-2026-09"
                    />
                  </div>

                  {/* 3. CLEINT (g1) */}
                  <div className={`opf g1 ${lang === 'ar' ? 'opf-ar' : ''}`}>
                    <label>{lang === 'ar' ? 'العميل' : 'CLEINT'} <i>{lang === 'ar' ? 'نص' : 'Text'}</i> *</label>
                    <SearchableSelect
                      value={newOp.clientId || newOp.client}
                      options={customerOptions}
                      placeholder={lang === 'ar' ? '-- اختر العميل --' : '-- Select Client --'}
                      onChange={(val, item) => {
                        const cObj = item || customerOptions.find((c) => c.value === val)?.item;
                        setNewOp({
                          ...newOp,
                          clientId: cObj ? (cObj.customerId || cObj.id) : val,
                          client: cObj ? (cObj.companyName || cObj.name) : val,
                        });
                      }}
                    />
                  </div>

                  {/* 4. Shipping Line (g2) */}
                  <div className={`opf g2 ${lang === 'ar' ? 'opf-ar' : ''}`}>
                    <label>{lang === 'ar' ? 'الخط الملاحي' : 'Shipping Line'} <i>{lang === 'ar' ? 'نص' : 'Text'}</i></label>
                    <SearchableSelect
                      value={newOp.shippingLineId || newOp.line}
                      options={shippingLineOptions}
                      placeholder={lang === 'ar' ? '-- اختر الخط الملاحي --' : '-- Select Shipping Line --'}
                      onChange={(val, item) => {
                        const lObj = item || shippingLineOptions.find((l) => l.value === val)?.item;
                        setNewOp({
                          ...newOp,
                          shippingLineId: lObj ? lObj.id : val,
                          line: lObj ? lObj.name : val,
                        });
                      }}
                    />
                  </div>

                  {/* 5. POL (g2) */}
                  <div className={`opf g2 ${lang === 'ar' ? 'opf-ar' : ''}`}>
                    <label>{lang === 'ar' ? 'ميناء الشحن (POL)' : 'POL'} <i>{lang === 'ar' ? 'نص' : 'Text'}</i></label>
                    <SearchableSelect
                      value={newOp.portId || newOp.port}
                      options={egyptianPortOptions}
                      placeholder={lang === 'ar' ? '-- اختر الميناء --' : '-- Select Port (POL) --'}
                      onChange={(val, item) => {
                        const pObj = item || portOptions.find((p) => p.value === val)?.item;
                        const nextPortId = pObj ? pObj.id : val;
                        setNewOp({
                          ...newOp,
                          portId: nextPortId,
                          port: pObj ? pObj.name : val,
                          terminalId: nextPortId === newOp.portId ? newOp.terminalId : '',
                          terminal: nextPortId === newOp.portId ? newOp.terminal : '',
                        });
                      }}
                    />
                  </div>

                  {/* 5b. Terminal (g2 optional) */}
                  <div className={`opf g2 ${lang === 'ar' ? 'opf-ar' : ''}`}>
                    <label>{lang === 'ar' ? 'المحطة (Terminal)' : 'Terminal'} <i>{lang === 'ar' ? 'اختياري' : 'Text (optional)'}</i></label>
                    <SearchableSelect
                      value={newOp.terminalId || newOp.terminal}
                      options={getTerminalsForPort(newOp.portId)}
                      disabled={!newOp.portId}
                      placeholder={
                        !newOp.portId
                          ? (lang === 'ar' ? '-- اختر POL أولاً --' : '-- Select POL first --')
                          : getTerminalsForPort(newOp.portId).length === 0
                            ? (lang === 'ar' ? 'لا توجد محطات لهذا الميناء' : 'No terminals for port')
                            : (lang === 'ar' ? '-- اختر المحطة --' : '-- Select Terminal --')
                      }
                      onChange={(val, item) => {
                        const tObj = item || portTerminalOptions.find((t) => t.value === val)?.item;
                        setNewOp({
                          ...newOp,
                          terminalId: tObj ? tObj.id : val,
                          terminal: tObj ? tObj.name : val,
                        });
                      }}
                    />
                  </div>

                  {/* 6. POW (g2 optional) */}
                  <div className={`opf g2 ${lang === 'ar' ? 'opf-ar' : ''}`}>
                    <label>{lang === 'ar' ? 'ميناء الوصول (POW)' : 'POW'} <i>{lang === 'ar' ? 'اختياري' : 'Text (optional)'}</i></label>
                    <SearchableSelect
                      value={newOp.powId || newOp.pow}
                      options={portOptions}
                      placeholder={lang === 'ar' ? 'لا يوجد (None)' : 'None'}
                      onChange={(val, item) => {
                        const pObj = item || portOptions.find((p) => p.value === val)?.item;
                        setNewOp({
                          ...newOp,
                          powId: pObj ? pObj.id : val,
                          pow: pObj ? pObj.name : val,
                        });
                      }}
                    />
                    <div className="op-hint">{lang === 'ar' ? 'اتركه فارغاً لاستخدام نفس ميناء الشحن' : 'Leave empty to use the POL'}</div>
                  </div>

                  {/* 7. CUT OFF (g3 optional) */}
                  <div className={`opf g3 ${lang === 'ar' ? 'opf-ar' : ''}`}>
                    <label>{lang === 'ar' ? 'تاريخ Cut Off' : 'CUT OFF'} <i>{lang === 'ar' ? '(اختياري)' : '((optional))'}</i></label>
                    <FastDateInput
                      value={newOp.freeOrCut}
                      onChange={(d) => setNewOp({ ...newOp, freeOrCut: d })}
                      placeholder="DD-MMM-YYYY (e.g. 1/11)"
                    />
                  </div>
                </>
              ) : (
                <>
                  {/* IMPORT FIELDS */}
                  {/* 1. CLEINT (g1) */}
                  <div className={`opf g1 ${lang === 'ar' ? 'opf-ar' : ''}`}>
                    <label>{lang === 'ar' ? 'العميل' : 'CLEINT'} <i>{lang === 'ar' ? 'نص' : 'Text'}</i> *</label>
                    <SearchableSelect
                      value={newOp.clientId || newOp.client}
                      options={customerOptions}
                      placeholder={lang === 'ar' ? '-- اختر العميل --' : '-- Select Client --'}
                      onChange={(val, item) => {
                        const cObj = item || customerOptions.find((c) => c.value === val)?.item;
                        setNewOp({
                          ...newOp,
                          clientId: cObj ? (cObj.customerId || cObj.id) : val,
                          client: cObj ? (cObj.companyName || cObj.name) : val,
                        });
                      }}
                    />
                  </div>

                  {/* 2. M/BL Number (g1) */}
                  <div className={`opf g1 ${lang === 'ar' ? 'opf-ar' : ''}`}>
                    <label>{lang === 'ar' ? 'رقم البوليصة (M/BL)' : 'M/BL Number'} <i>{lang === 'ar' ? 'رقم / معرف' : 'Number / ID'}</i> *</label>
                    <input
                      type="text"
                      required
                      value={newOp.blOrBooking}
                      onChange={(e) => setNewOp({ ...newOp, blOrBooking: e.target.value })}
                      placeholder="HUSG50003700"
                    />
                  </div>

                  {/* 3. Shipping Line (g2) */}
                  <div className={`opf g2 ${lang === 'ar' ? 'opf-ar' : ''}`}>
                    <label>{lang === 'ar' ? 'الخط الملاحي' : 'Shipping Line'} <i>{lang === 'ar' ? 'نص' : 'Text'}</i></label>
                    <SearchableSelect
                      value={newOp.shippingLineId || newOp.line}
                      options={shippingLineOptions}
                      placeholder={lang === 'ar' ? '-- اختر الخط الملاحي --' : '-- Select Shipping Line --'}
                      onChange={(val, item) => {
                        const lObj = item || shippingLineOptions.find((l) => l.value === val)?.item;
                        setNewOp({
                          ...newOp,
                          shippingLineId: lObj ? lObj.id : val,
                          line: lObj ? lObj.name : val,
                        });
                      }}
                    />
                  </div>

                  {/* 4. destination (g2) */}
                  <div className={`opf g2 ${lang === 'ar' ? 'opf-ar' : ''}`}>
                    <label>{lang === 'ar' ? 'مكان التعتيق / الوجهة' : 'destination'} <i>{lang === 'ar' ? 'اختيار' : 'Select'}</i></label>
                    <SearchableSelect
                      value={newOp.dest}
                      options={destinationOptions}
                      allowCustom={true}
                      placeholder={lang === 'ar' ? '-- اختر الوجهة --' : '-- Select Destination --'}
                      onChange={(val) => setNewOp({ ...newOp, dest: val })}
                    />
                  </div>

                  {/* 5. POD (g2) */}
                  <div className={`opf g2 ${lang === 'ar' ? 'opf-ar' : ''}`}>
                    <label>{lang === 'ar' ? 'ميناء الوصول (POD)' : 'POD'} <i>{lang === 'ar' ? 'نص' : 'Text'}</i></label>
                    <SearchableSelect
                      value={newOp.portId || newOp.port}
                      options={egyptianPortOptions}
                      placeholder={lang === 'ar' ? '-- اختر الميناء --' : '-- Select Port (POD) --'}
                      onChange={(val, item) => {
                        const pObj = item || portOptions.find((p) => p.value === val)?.item;
                        const nextPortId = pObj ? pObj.id : val;
                        setNewOp({
                          ...newOp,
                          portId: nextPortId,
                          port: pObj ? pObj.name : val,
                          terminalId: nextPortId === newOp.portId ? newOp.terminalId : '',
                          terminal: nextPortId === newOp.portId ? newOp.terminal : '',
                        });
                      }}
                    />
                  </div>

                  {/* 5b. Terminal (g2 optional) */}
                  <div className={`opf g2 ${lang === 'ar' ? 'opf-ar' : ''}`}>
                    <label>{lang === 'ar' ? 'المحطة (Terminal)' : 'Terminal'} <i>{lang === 'ar' ? 'اختياري' : 'Text (optional)'}</i></label>
                    <SearchableSelect
                      value={newOp.terminalId || newOp.terminal}
                      options={getTerminalsForPort(newOp.portId)}
                      disabled={!newOp.portId}
                      placeholder={
                        !newOp.portId
                          ? (lang === 'ar' ? '-- اختر POD أولاً --' : '-- Select POD first --')
                          : getTerminalsForPort(newOp.portId).length === 0
                            ? (lang === 'ar' ? 'لا توجد محطات لهذا الميناء' : 'No terminals for port')
                            : (lang === 'ar' ? '-- اختر المحطة --' : '-- Select Terminal --')
                      }
                      onChange={(val, item) => {
                        const tObj = item || portTerminalOptions.find((t) => t.value === val)?.item;
                        setNewOp({
                          ...newOp,
                          terminalId: tObj ? tObj.id : val,
                          terminal: tObj ? tObj.name : val,
                        });
                      }}
                    />
                  </div>

                  {/* 6. Free Time Till (g2) */}
                  <div className={`opf g2 ${lang === 'ar' ? 'opf-ar' : ''}`}>
                    <label>{lang === 'ar' ? 'نهاية فترة السماح' : 'free time till'} <i>{lang === 'ar' ? 'تاريخ' : 'Date'}</i></label>
                    <FastDateInput
                      value={newOp.freeOrCut}
                      onChange={(d) => setNewOp({ ...newOp, freeOrCut: d })}
                      placeholder="DD-MMM-YYYY (e.g. 1/11)"
                    />
                  </div>

                  {/* 7. Required Offloading Date (g3) */}
                  <div className={`opf g3 ${lang === 'ar' ? 'opf-ar' : ''}`}>
                    <label>{lang === 'ar' ? 'تاريخ التعتيق المطلوب' : 'Required Offloading Date'}</label>
                    <FastDateInput
                      value={newOp.reqDate}
                      onChange={(d) => setNewOp({ ...newOp, reqDate: d })}
                      placeholder="DD-MMM-YYYY (e.g. 1/11)"
                    />
                  </div>

                  {/* 8. Required Offloading Time (g3) */}
                  <div className={`opf g3 ${lang === 'ar' ? 'opf-ar' : ''}`}>
                    <label>{lang === 'ar' ? 'وقت التعتيق المطلوب' : 'Required Offloading Time'}</label>
                    <FastTimeInput
                      value={newOp.reqTime}
                      onChange={(t) => setNewOp({ ...newOp, reqTime: t })}
                      placeholder="HH:mm (e.g. 8 or 10p)"
                    />
                  </div>
                </>
              )}
            </div>

            <div className="opfoot">
              <div className="opcount">
                <label className="font-semibold text-slate-700">
                  {lang === 'ar' ? 'عدد الحاويات في هذه العملية' : 'Containers in this operation'}
                </label>
                <input
                  ref={cntrCountInputRef}
                  type="number"
                  min="0"
                  max="200"
                  value={newOp.cntrCount === '' ? '' : newOp.cntrCount}
                  onChange={(e) => {
                    const val = e.target.value;
                    setNewOp({
                      ...newOp,
                      cntrCount: val === '' ? '' : Math.max(0, parseInt(val, 10) || 0),
                    });
                  }}
                  className={`font-bold text-center px-3 py-1.5 rounded-lg border text-sm transition ${(!newOp.cntrCount || Number(newOp.cntrCount) <= 0)
                    ? 'border-amber-400 bg-amber-50/70 text-amber-900 focus:ring-amber-300'
                    : 'border-slate-300 bg-white text-slate-900 focus:border-sky-500'
                    }`}
                  placeholder="0"
                />
              </div>

              <button type="submit" className="ebtn go">
                {lang === 'ar' ? 'إنشاء العملية' : 'Create operation'}
              </button>

              <span className="text-xs text-slate-400">
                {lang === 'ar'
                  ? 'املأ بيانات الشحنة المشتركة واضغط إنشاء — سيتم تجميع الصفوف التي تشترك في نفس البوليصة تلقائياً.'
                  : 'Fill the shipment details once and press Create — rows that share one M/BL are grouped together automatically.'}
              </span>
            </div>
          </form>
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
      <div className="ebar flex flex-wrap items-center justify-between gap-3">
        {/* Left Side: Direction Tabs + Deleted + Upload Report */}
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

          {/* Upload Report Button */}
          {canUploadReport && (
            <button
              type="button"
              onClick={onOpenUploadModal}
              className="ebtn text-xs font-semibold flex items-center gap-1.5 bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 shadow-2xs"
            >
              <Upload size={13} className="text-slate-600" />
              <span>{lang === 'ar' ? 'رفع التقرير' : 'Upload Report'}</span>
            </button>
          )}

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

          {canUploadReport && unsavedDraftsCount > 0 && onSaveAllToDatabase && (
            <button
              type="button"
              onClick={onSaveAllToDatabase}
              className="ebtn text-xs font-bold flex items-center gap-1.5 text-white bg-emerald-600 hover:bg-emerald-700 border border-emerald-700 shadow-sm transition active:scale-95 animate-pulse"
              title={lang === 'ar' ? 'حفظ كافة الشحنات غير المسجلة في قاعدة البيانات SQL Server' : 'Save all unpersisted shipments to SQL Server'}
            >
              <Database size={13} />
              <span>{lang === 'ar' ? `حفظ في الداتا بيز (${unsavedDraftsCount})` : `Save to DB (${unsavedDraftsCount})`}</span>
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

      {/* 3. Search Bar & Unified Single-Row Filters Toolbar */}
      {!isFclSideTab && (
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
        <div className="space-y-4 my-2">
          {/* Top Bar of Deleted Operations */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-white border border-rose-200/80 shadow-xs">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                <Trash2 size={20} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-slate-900">
                    {lang === 'ar' ? 'سجل العمليات والشحنات غير النشطة' : 'Inactive Operations Archive'}
                  </h3>
                  <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-rose-100 text-rose-700">
                    {(debouncedSearchTerm || activeFiltersCount > 0)
                      ? (lang === 'ar'
                        ? `${serverTotalCount} من أصل ${counts?.inactiveCount ?? serverTotalCount} شحنة غير نشطة`
                        : `${serverTotalCount} of ${counts?.inactiveCount ?? serverTotalCount} inactive`)
                      : (lang === 'ar'
                        ? `${serverTotalCount} شحنة غير نشطة`
                        : `${serverTotalCount} inactive`)}
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  {lang === 'ar'
                    ? 'يتم أرشفة جميع العمليات غير النشطة هنا مع توثيق اسم المستخدم وتاريخ وساعة الإيقاف بدقة'
                    : 'All inactive operations are securely archived here with author and exact timestamp'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  clearTabPagesCache();
                  fetchServerPage(page, debouncedSearchTerm, filters, 'Deleted');
                  if (onRefreshDeleted) onRefreshDeleted();
                }}
                disabled={isPageLoading}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-xs font-semibold shadow-2xs transition cursor-pointer disabled:opacity-50"
              >
                <RefreshCw size={13} className={isPageLoading ? 'animate-spin text-rose-600' : 'text-slate-500'} />
                <span>{lang === 'ar' ? 'تحديث' : 'Refresh'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleTabClick('Import')}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition cursor-pointer shadow-xs"
              >
                <ChevronLeft size={14} className={lang === 'ar' ? 'rotate-180' : ''} />
                <span>{lang === 'ar' ? 'العودة للشحنات النشطة' : 'Back to Active Shipments'}</span>
              </button>
            </div>
          </div>

          {/* Active Search / Filters Banner for Inactive */}
          {(debouncedSearchTerm || activeFiltersCount > 0) && (
            <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs shadow-2xs">
              <div className="flex items-center gap-2">
                <Search size={14} className="text-amber-600 shrink-0" />
                <span>
                  {lang === 'ar'
                    ? `تصفية البحث نشطة: "${debouncedSearchTerm || 'فلاتر مخصصة'}" (إجمالي النتائج: ${serverTotalCount} شحنة غير نشطة)`
                    : `Search filter active: "${debouncedSearchTerm || 'Active Filters'}" (${serverTotalCount} total inactive)`}
                </span>
              </div>
              <button
                type="button"
                onClick={handleResetFilters}
                className="px-3 py-1 rounded-xl bg-amber-200/90 hover:bg-amber-300 text-amber-950 font-bold transition cursor-pointer flex items-center gap-1 shrink-0"
              >
                <X size={12} />
                <span>{lang === 'ar' ? 'إلغاء البحث وعرض كل الشحنات غير النشطة' : 'Clear search & show all'}</span>
              </button>
            </div>
          )}

          {/* Deleted Operations Table or Empty State */}
          {isPageLoading && activeDeletedOperations.length === 0 ? (
            <div className="overflow-x-auto bg-white rounded-2xl border border-slate-200/90 shadow-xs">
              <table className="w-full text-start border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50/90 border-b border-slate-200 text-slate-700 font-bold uppercase tracking-wider text-[11px]">
                    <th className="py-3 px-3 text-start"># / {lang === 'ar' ? 'رقم الشحنة' : 'Shipment No'}</th>
                    <th className="py-3 px-3 text-start">{lang === 'ar' ? 'النوع' : 'Type'}</th>
                    <th className="py-3 px-3 text-start">{lang === 'ar' ? 'البوليصة / البوكينج' : 'BL / Booking'}</th>
                    <th className="py-3 px-3 text-start">{lang === 'ar' ? 'العميل والخط' : 'Client & Line'}</th>
                    <th className="py-3 px-3 text-start">{lang === 'ar' ? 'الحاويات' : 'Containers'}</th>
                    <th className="py-3 px-3 text-start bg-rose-50/60 text-rose-950 border-x border-rose-100">
                      {lang === 'ar' ? 'تم الإيقاف بواسطة' : 'Inactive By'}
                    </th>
                    <th className="py-3 px-3 text-start bg-rose-50/60 text-rose-950">
                      {lang === 'ar' ? 'تاريخ وساعة الإيقاف' : 'Inactive At'}
                    </th>
                    <th className="py-3 px-3 text-center">{lang === 'ar' ? 'الإجراءات' : 'Actions'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {Array.from({ length: 5 }).map((_, idx) => (
                    <tr key={`del_skel_${idx}`} className="border-b border-slate-100">
                      <td className="py-3 px-3"><div className="h-4 w-16 bg-slate-200/70 rounded-md animate-pulse" /></td>
                      <td className="py-3 px-3"><div className="h-5 w-14 bg-slate-200/70 rounded-full animate-pulse" /></td>
                      <td className="py-3 px-3"><div className="h-4 w-24 bg-slate-200/70 rounded-md animate-pulse" /></td>
                      <td className="py-3 px-3 space-y-1">
                        <div className="h-3.5 w-28 bg-slate-200/70 rounded-md animate-pulse" />
                        <div className="h-3 w-16 bg-slate-100 rounded-md animate-pulse" />
                      </td>
                      <td className="py-3 px-3"><div className="h-4 w-20 bg-slate-200/70 rounded-md animate-pulse" /></td>
                      <td className="py-3 px-3 bg-rose-50/20 border-x border-rose-100">
                        <div className="h-6 w-20 bg-rose-100/60 rounded-xl animate-pulse" />
                      </td>
                      <td className="py-3 px-3 bg-rose-50/20"><div className="h-4 w-28 bg-slate-200/70 rounded-md animate-pulse" /></td>
                      <td className="py-3 px-3 text-center">
                        <div className="h-7 w-20 bg-slate-200/50 rounded-xl mx-auto animate-pulse" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : activeDeletedOperations.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-rose-200 bg-rose-50/30 p-12 text-center space-y-3">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-100 text-rose-600">
                <Trash2 size={24} />
              </div>
              <h4 className="text-sm font-bold text-slate-800">
                {lang === 'ar' ? 'لا توجد شحنات غير نشطة مطابقة' : 'No Matching Inactive Shipments'}
              </h4>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                {(debouncedSearchTerm || activeFiltersCount > 0)
                  ? (lang === 'ar'
                    ? 'لم يتم العثور على أي شحنات غير نشطة تطابق معايير البحث أو الفلتر المحددة.'
                    : 'No inactive operations matched your search or filter criteria.')
                  : (lang === 'ar'
                    ? 'لم يتم العثور على أي شحنات غير نشطة مسجلة في الأرشيف.'
                    : 'No inactive operations found in the archive.')}
              </p>
              {(debouncedSearchTerm || activeFiltersCount > 0) && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-xs transition cursor-pointer"
                >
                  <X size={12} />
                  <span>{lang === 'ar' ? 'إلغاء البحث وعرض كل الشحنات غير النشطة' : 'Clear search & show all'}</span>
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="overflow-x-auto bg-white rounded-2xl border border-slate-200/90 shadow-xs">
                <table className="w-full text-start border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50/90 border-b border-slate-200 text-slate-700 font-bold uppercase tracking-wider text-[11px]">
                      <th className="py-3 px-3 text-start"># / {lang === 'ar' ? 'رقم الشحنة' : 'Shipment No'}</th>
                      <th className="py-3 px-3 text-start">{lang === 'ar' ? 'النوع' : 'Type'}</th>
                      <th className="py-3 px-3 text-start">{lang === 'ar' ? 'البوليصة / البوكينج' : 'BL / Booking'}</th>
                      <th className="py-3 px-3 text-start">{lang === 'ar' ? 'العميل والخط' : 'Client & Line'}</th>
                      <th className="py-3 px-3 text-start">{lang === 'ar' ? 'الحاويات' : 'Containers'}</th>
                      <th className="py-3 px-3 text-start bg-rose-50/60 text-rose-900 border-x border-rose-100">
                        {lang === 'ar' ? 'تم الإيقاف بواسطة' : 'Inactive By'}
                      </th>
                      <th className="py-3 px-3 text-start bg-rose-50/60 text-rose-900">
                        {lang === 'ar' ? 'تاريخ وساعة الإيقاف' : 'Inactive At'}
                      </th>
                      <th className="py-3 px-3 text-center">
                        {lang === 'ar' ? 'التفاصيل الكاملة' : 'Full Details'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {activeDeletedOperations.map((op, idx) => {
                      const isImport = op.operationType === 'Import' || op.operationType === 1;
                      const refNum = isImport ? op.importDetails?.mblNumber : op.exportDetails?.bookingNumber;
                      return (
                        <tr key={op.id || idx} className="hover:bg-rose-50/20 transition-colors">
                          <td className="py-3 px-3 font-semibold text-slate-800">
                            {op.shipmentNumber || `#${(page - 1) * inactivePageSize + idx + 1}`}
                          </td>
                          <td className="py-3 px-3">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${isImport
                                ? 'bg-sky-50 text-sky-700 border border-sky-200'
                                : 'bg-purple-50 text-purple-700 border border-purple-200'
                                }`}
                            >
                              {isImport ? 'Import' : 'Export'}
                            </span>
                          </td>
                          <td className="py-3 px-3 font-medium text-slate-900">
                            {refNum || '—'}
                          </td>
                          <td className="py-3 px-3">
                            <div className="font-semibold text-slate-800">{op.clientName || '—'}</div>
                            <div className="text-[11px] text-slate-500">{op.shippingLineName || '—'}</div>
                          </td>
                          <td className="py-3 px-3">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-semibold text-slate-700">
                                {op.numberOfContainers || (op.containers?.length || 0)} {lang === 'ar' ? 'حاوية' : 'cntrs'}
                              </span>
                              {(op.containers || []).slice(0, 3).map((c, cIdx) => (
                                <span key={cIdx} className="px-1.5 py-0.5 rounded bg-slate-100 text-[10px] text-slate-600 font-mono">
                                  {c.containerNumber || '—'}
                                </span>
                              ))}
                              {(op.containers?.length || 0) > 3 && (
                                <span className="text-[10px] text-slate-400 font-medium">
                                  +{(op.containers?.length || 0) - 3}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-3 bg-rose-50/30 border-x border-rose-100">
                            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white border border-rose-200 text-rose-800 font-bold shadow-2xs">
                              <span className="w-2 h-2 rounded-full bg-rose-500"></span>
                              <span>{op.deletedByName || (lang === 'ar' ? 'مستخدم' : 'User')}</span>
                            </div>
                          </td>
                          <td className="py-3 px-3 bg-rose-50/30 font-medium text-slate-700">
                            <div className="flex flex-col">
                              <span className="font-semibold text-slate-800">
                                {fmtUpdateDateTime(op.deletedAtUtc)}
                              </span>
                            </div>
                          </td>
                          <td className="py-3 px-3 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleOpenDeletedDetails(op)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shadow-2xs transition cursor-pointer active:scale-95"
                                title={lang === 'ar' ? 'عرض تفاصيل العملية المحذوفة بالكامل' : 'View Full Operation Details'}
                              >
                                <Eye size={13} className="text-sky-400" />
                                <span>{lang === 'ar' ? 'عرض التفاصيل' : 'Details'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => openStatusHistoryForOp(op)}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 text-xs font-semibold shadow-2xs transition cursor-pointer active:scale-95"
                                title={lang === 'ar' ? 'سجل وتاريخ تغيرات الحالة (Status History)' : 'Status History Timeline'}
                              >
                                <History size={12} className="text-sky-600" />
                                <span>{lang === 'ar' ? 'السجل' : 'History'}</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Inactive Pagination Controls */}
              {activeDeletedOperations.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-white rounded-xl border border-slate-200 text-xs shadow-2xs">
                  <div className="flex items-center gap-3 text-slate-500 font-medium">
                    <span>
                      {lang === 'ar'
                        ? `الصفحة ${page} من ${serverTotalPages} (${serverTotalCount} شحنة غير نشطة · ${serverTotalContainers} حاوية)`
                        : `Page ${page} of ${serverTotalPages} (${serverTotalCount} inactive · ${serverTotalContainers} cntrs)`}
                    </span>
                    <div className="flex items-center gap-1.5 border-s border-slate-200 ps-3">
                      <span className="text-slate-400">{lang === 'ar' ? 'لكل صفحة:' : 'Per page:'}</span>
                      <select
                        value={inactivePageSize}
                        onChange={(e) => {
                          setInactivePageSize(Number(e.target.value));
                          setPage(1);
                        }}
                        className="bg-slate-50 border border-slate-200 rounded-md px-1.5 py-0.5 text-slate-700 font-semibold cursor-pointer focus:outline-none focus:border-rose-500"
                      >
                        <option value={10}>10</option>
                        <option value={20}>20</option>
                        <option value={50}>50</option>
                        <option value={100}>100</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed font-medium text-slate-700 transition"
                    >
                      {lang === 'ar' ? 'السابق' : 'Previous'}
                    </button>

                    {Array.from({ length: Math.min(5, serverTotalPages) }, (_, i) => {
                      let pNum;
                      if (serverTotalPages <= 5) {
                        pNum = i + 1;
                      } else if (page <= 3) {
                        pNum = i + 1;
                      } else if (page >= serverTotalPages - 2) {
                        pNum = serverTotalPages - 4 + i;
                      } else {
                        pNum = page - 2 + i;
                      }
                      const isActive = pNum === page;
                      return (
                        <button
                          key={pNum}
                          type="button"
                          onClick={() => setPage(pNum)}
                          className={`min-w-7 h-7 px-2 rounded-lg font-bold text-xs transition cursor-pointer ${
                            isActive
                              ? 'bg-rose-600 text-white shadow-2xs'
                              : 'border border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                          }`}
                        >
                          {pNum}
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      disabled={page >= serverTotalPages}
                      onClick={() => setPage((p) => Math.min(serverTotalPages, p + 1))}
                      className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed font-medium text-slate-700 transition"
                    >
                      {lang === 'ar' ? 'التالي' : 'Next'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      ) : currentDir === 'Delivered' ? (
        <div className="space-y-4 my-2">
          {/* Top Bar of Delivered Operations */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-white border border-emerald-200/80 shadow-xs">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 shadow-2xs">
                <CheckCircle2 size={20} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-slate-900">
                    {lang === 'ar' ? 'سجل العمليات والشحنات المسلّمة' : 'Delivered Operations Archive'}
                  </h3>
                  <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
                    {searchTerm
                      ? (lang === 'ar'
                        ? `${serverTotalCount} من أصل ${counts?.deliveredCount ?? serverTotalCount} شحنة مسلّمة`
                        : `${serverTotalCount} of ${counts?.deliveredCount ?? serverTotalCount} delivered`)
                      : (lang === 'ar'
                        ? `${serverTotalCount} شحنة مسلّمة`
                        : `${serverTotalCount} delivered`)}
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  {lang === 'ar'
                    ? 'يتم أرشفة جميع العمليات المسلّمة هنا مع توثيق تفاصيل وتاريخ وساعة التسليم بدقة'
                    : 'All delivered operations are securely archived here with details and exact timestamp'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  clearTabPagesCache();
                  fetchServerPage(page, debouncedSearchTerm, filters, 'Delivered');
                  if (onRefreshDelivered) onRefreshDelivered(true);
                }}
                disabled={isPageLoading || isLoadingDelivered}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-xs font-semibold shadow-2xs transition cursor-pointer disabled:opacity-50"
              >
                <RefreshCw size={13} className={isPageLoading || isLoadingDelivered ? 'animate-spin text-emerald-600' : 'text-slate-500'} />
                <span>{lang === 'ar' ? 'تحديث' : 'Refresh'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleTabClick('Import')}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition cursor-pointer shadow-xs"
              >
                <ChevronLeft size={14} />
                <span>{lang === 'ar' ? 'العودة للشحنات النشطة' : 'Back to Active Shipments'}</span>
              </button>
            </div>
          </div>

          {/* Active Search Filter Banner for Delivered */}
          {searchTerm && (
            <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs shadow-2xs">
              <div className="flex items-center gap-2">
                <Search size={14} className="text-amber-600 shrink-0" />
                <span>
                  {lang === 'ar'
                    ? `تصفية البحث نشطة: "${searchTerm}" (إجمالي النتائج: ${serverTotalCount} شحنة مسلّمة)`
                    : `Search filter active: "${searchTerm}" (${serverTotalCount} total delivered)`}
                </span>
              </div>
              <button
                type="button"
                onClick={() => { setSearchTerm(''); setPage(1); }}
                className="px-3 py-1 rounded-xl bg-amber-200/90 hover:bg-amber-300 text-amber-950 font-bold transition cursor-pointer flex items-center gap-1 shrink-0"
              >
                <X size={12} />
                <span>{lang === 'ar' ? 'إلغاء البحث وعرض كل الشحنات المسلّمة' : 'Clear search & show all'}</span>
              </button>
            </div>
          )}

          {/* Delivered Operations Table or Empty State */}
          {isPageLoading && activeDeliveredOperations.length === 0 ? (
            <div className="overflow-x-auto bg-white rounded-2xl border border-slate-200/90 shadow-xs">
              <table className="w-full text-start border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50/90 border-b border-slate-200 text-slate-700 font-bold uppercase tracking-wider text-[11px]">
                    <th className="py-3 px-3 text-start"># / {lang === 'ar' ? 'رقم الشحنة' : 'Shipment No'}</th>
                    <th className="py-3 px-3 text-start">{lang === 'ar' ? 'النوع' : 'Type'}</th>
                    <th className="py-3 px-3 text-start">{lang === 'ar' ? 'البوليصة / البوكينج' : 'BL / Booking'}</th>
                    <th className="py-3 px-3 text-start">{lang === 'ar' ? 'العميل والخط' : 'Client & Line'}</th>
                    <th className="py-3 px-3 text-start">{lang === 'ar' ? 'الحاويات' : 'Containers'}</th>
                    <th className="py-3 px-3 text-start bg-emerald-50/60 text-emerald-950 border-x border-emerald-100">
                      {lang === 'ar' ? 'تم التسليم بواسطة' : 'Delivered By'}
                    </th>
                    <th className="py-3 px-3 text-start bg-emerald-50/60 text-emerald-950">
                      {lang === 'ar' ? 'تاريخ وساعة التسليم' : 'Delivered At'}
                    </th>
                    <th className="py-3 px-3 text-center">{lang === 'ar' ? 'الإجراءات' : 'Actions'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {Array.from({ length: 5 }).map((_, idx) => (
                    <tr key={`del_skel_${idx}`} className="border-b border-slate-100">
                      <td className="py-3 px-3"><div className="h-4 w-16 bg-slate-200/70 rounded-md animate-pulse" /></td>
                      <td className="py-3 px-3"><div className="h-5 w-14 bg-slate-200/70 rounded-full animate-pulse" /></td>
                      <td className="py-3 px-3"><div className="h-4 w-24 bg-slate-200/70 rounded-md animate-pulse" /></td>
                      <td className="py-3 px-3 space-y-1">
                        <div className="h-3.5 w-28 bg-slate-200/70 rounded-md animate-pulse" />
                        <div className="h-3 w-16 bg-slate-100 rounded-md animate-pulse" />
                      </td>
                      <td className="py-3 px-3"><div className="h-4 w-20 bg-slate-200/70 rounded-md animate-pulse" /></td>
                      <td className="py-3 px-3 bg-emerald-50/20 border-x border-emerald-100">
                        <div className="h-6 w-20 bg-emerald-100/60 rounded-xl animate-pulse" />
                      </td>
                      <td className="py-3 px-3 bg-emerald-50/20"><div className="h-4 w-28 bg-slate-200/70 rounded-md animate-pulse" /></td>
                      <td className="py-3 px-3 text-center">
                        <div className="h-7 w-24 bg-slate-200/50 rounded-xl mx-auto animate-pulse" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : activeDeliveredOperations.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-emerald-200 bg-emerald-50/30 p-12 text-center space-y-3">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600">
                <CheckCircle2 size={24} />
              </div>
              <h4 className="text-sm font-bold text-slate-800">
                {lang === 'ar' ? 'لا توجد شحنات مسلّمة مطابقة' : 'No Matching Delivered Shipments'}
              </h4>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                {searchTerm
                  ? (lang === 'ar'
                    ? `لم يتم العثور على أي شحنات مسلّمة تطابق البحث "${searchTerm}".`
                    : `No delivered operations matched search "${searchTerm}".`)
                  : (lang === 'ar'
                    ? 'لم يتم العثور على أي شحنات مسلّمة مسجلة في الأرشيف.'
                    : 'No delivered operations found in the archive.')}
              </p>
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => { setSearchTerm(''); setPage(1); }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs transition cursor-pointer"
                >
                  <X size={12} />
                  <span>{lang === 'ar' ? 'إلغاء البحث وعرض كل الشحنات المسلّمة' : 'Clear search & show all'}</span>
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="overflow-x-auto bg-white rounded-2xl border border-slate-200/90 shadow-xs">
                <table className="w-full text-start border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50/90 border-b border-slate-200 text-slate-700 font-bold uppercase tracking-wider text-[11px]">
                      <th className="py-3 px-3 text-start"># / {lang === 'ar' ? 'رقم الشحنة' : 'Shipment No'}</th>
                      <th className="py-3 px-3 text-start">{lang === 'ar' ? 'النوع' : 'Type'}</th>
                      <th className="py-3 px-3 text-start">{lang === 'ar' ? 'البوليصة / البوكينج' : 'BL / Booking'}</th>
                      <th className="py-3 px-3 text-start">{lang === 'ar' ? 'العميل والخط' : 'Client & Line'}</th>
                      <th className="py-3 px-3 text-start">{lang === 'ar' ? 'الحاويات' : 'Containers'}</th>
                      <th className="py-3 px-3 text-start bg-emerald-50/60 text-emerald-950 border-x border-emerald-100">
                        {lang === 'ar' ? 'تم التسليم بواسطة' : 'Delivered By'}
                      </th>
                      <th className="py-3 px-3 text-start bg-emerald-50/60 text-emerald-950">
                        {lang === 'ar' ? 'تاريخ وساعة التسليم' : 'Delivered At'}
                      </th>
                      <th className="py-3 px-3 text-center">
                        {lang === 'ar' ? 'الإجراءات' : 'Actions'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {activeDeliveredOperations.map((op, idx) => {
                      const isImport = op.operationType === 'Import' || op.operationType === 1;
                      const refNum = isImport ? op.importDetails?.mblNumber : op.exportDetails?.bookingNumber;
                      return (
                        <tr key={op.id || idx} className="hover:bg-emerald-50/20 transition-colors">
                          <td className="py-3 px-3 font-semibold text-slate-800">
                            {op.shipmentNumber || `#${(page - 1) * 20 + idx + 1}`}
                          </td>
                          <td className="py-3 px-3">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${isImport
                                ? 'bg-sky-50 text-sky-700 border border-sky-200'
                                : 'bg-purple-50 text-purple-700 border border-purple-200'
                                }`}
                            >
                              {isImport ? 'Import' : 'Export'}
                            </span>
                          </td>
                          <td className="py-3 px-3 font-medium text-slate-900">
                            {refNum || '—'}
                          </td>
                          <td className="py-3 px-3">
                            <div className="font-semibold text-slate-800">{op.clientName || '—'}</div>
                            <div className="text-[11px] text-slate-500">{op.shippingLineName || '—'}</div>
                          </td>
                          <td className="py-3 px-3">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-semibold text-slate-700">
                                {op.numberOfContainers || (op.containers?.length || 0)} {lang === 'ar' ? 'حاوية' : 'cntrs'}
                              </span>
                              {(op.containers || []).slice(0, 3).map((c, cIdx) => (
                                <span key={cIdx} className="px-1.5 py-0.5 rounded bg-slate-100 text-[10px] text-slate-600 font-mono">
                                  {c.containerNumber || '—'}
                                </span>
                              ))}
                              {(op.containers?.length || 0) > 3 && (
                                <span className="text-[10px] text-slate-400 font-medium">
                                  +{(op.containers?.length || 0) - 3}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-3 bg-emerald-50/30 border-x border-emerald-100">
                            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white border border-emerald-200 text-emerald-800 font-bold shadow-2xs">
                              <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                              <span>{op.deliveredByName || (lang === 'ar' ? 'مستخدم' : 'User')}</span>
                            </div>
                          </td>
                          <td className="py-3 px-3 bg-emerald-50/30 font-medium text-slate-700">
                            <div className="flex flex-col">
                              <span className="font-semibold text-slate-800">
                                {fmtUpdateDateTime(op.deliveredAtUtc)}
                              </span>
                            </div>
                          </td>
                          <td className="py-3 px-3 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleOpenDeliveredDetails(op)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shadow-2xs transition cursor-pointer active:scale-95"
                                title={lang === 'ar' ? 'عرض تفاصيل العملية المسلّمة بالكامل' : 'View Full Operation Details'}
                              >
                                <Eye size={13} className="text-sky-400" />
                                <span>{lang === 'ar' ? 'عرض التفاصيل' : 'Details'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => openStatusHistoryForOp(op)}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 text-xs font-semibold shadow-2xs transition cursor-pointer active:scale-95"
                                title={lang === 'ar' ? 'سجل وتاريخ تغيرات الحالة (Status History)' : 'Status History Timeline'}
                              >
                                <History size={12} className="text-sky-600" />
                                <span>{lang === 'ar' ? 'السجل' : 'History'}</span>
                              </button>
                              {canTakeOver && (
                                <button
                                  type="button"
                                  onClick={() => openReopenModalForOp(op)}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-semibold shadow-2xs transition cursor-pointer active:scale-95"
                                  title={lang === 'ar' ? 'إعادة فتح العملية للتعديل' : 'Reopen Operation'}
                                >
                                  <RotateCcw size={12} className="text-amber-700" />
                                  <span>{lang === 'ar' ? 'إعادة فتح' : 'Reopen'}</span>
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Delivered Pagination Controls */}
              {serverTotalPages > 1 && (
                <div className="flex items-center justify-between px-3 py-2 bg-white rounded-xl border border-slate-200 text-xs">
                  <span className="text-slate-500">
                    {lang === 'ar'
                      ? `الصفحة ${page} من ${serverTotalPages} (${serverTotalCount} شحنة مسلّمة)`
                      : `Page ${page} of ${serverTotalPages} (${serverTotalCount} delivered)`}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed font-medium"
                    >
                      {lang === 'ar' ? 'السابق' : 'Previous'}
                    </button>
                    <span className="px-2 py-1 font-bold text-slate-800">{page}</span>
                    <button
                      type="button"
                      disabled={page >= serverTotalPages}
                      onClick={() => setPage((p) => Math.min(serverTotalPages, p + 1))}
                      className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed font-medium"
                    >
                      {lang === 'ar' ? 'التالي' : 'Next'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-1">
          {/* Top Synchronized Horizontal Scrollbar */}
          <div
            ref={topScrollRef}
            onScroll={handleTopScroll}
            className="w-full overflow-x-auto overflow-y-hidden h-2.5 bg-slate-100 hover:bg-slate-200/70 border border-slate-200/80 rounded-t-lg transition-colors cursor-pointer scrollbar-thin"
            title={lang === 'ar' ? 'اسحب للتحرك يميناً ويساراً في الجدول من الأعلى' : 'Drag to scroll table horizontally from top'}
          >
            <div style={{ width: `${Math.max(tableScrollWidth, 5500)}px`, minWidth: `${Math.max(tableScrollWidth, 5500)}px`, height: '1px' }} />
          </div>

          <div
            className="egrid"
            ref={gridRef}
            onScroll={handleTableScroll}
            onWheel={handleTableWheel}
          >
            <table id="eTable">
              <thead>
                <tr>
                  {cols.map((c) => {
                    if (c.k === 'sel') {
                      const isAllSelected =
                        paginatedShipments.length > 0 &&
                        paginatedShipments.every((s, idx) => selectedOps.has(s[0]?._ref || `ship_${idx}`));

                      return (
                        <th
                          key={c.k}
                          className={`grp-${c.g} text-center`}
                          style={{ width: `${c.w}px`, minWidth: `${c.w}px` }}
                        >
                          <div className="flex flex-col items-center justify-center gap-1">
                            <div>{c.h}</div>
                            <input
                              type="checkbox"
                              checked={isAllSelected}
                              onChange={() => {
                                if (isAllSelected) {
                                  setSelectedOps(new Set());
                                } else {
                                  const allRefs = paginatedShipments.map(
                                    (s, idx) => s[0]?._ref || `ship_${idx}`
                                  );
                                  setSelectedOps(new Set(allRefs));
                                }
                              }}
                              className="w-4 h-4 rounded text-sky-600 border-slate-300 focus:ring-sky-500 cursor-pointer"
                              title="تحديد الكل / إلغاء التحديد"
                            />
                          </div>
                        </th>
                      );
                    }

                    return (
                      <th
                        key={c.k}
                        className={`grp-${c.g} text-center`}
                        style={{ width: `${c.w}px`, minWidth: `${c.w}px`, textAlign: 'center' }}
                      >
                        <div className="flex items-center justify-center gap-1 w-full text-center">
                          <span className="font-bold text-[11.5px] leading-tight text-center">{c.h}</span>
                          {c.locked && (
                            <span className="text-[11px] opacity-75 select-none shrink-0" title="Append-only column (لا يمكن تعديل السجلات السابقة)">🔒</span>
                          )}
                        </div>
                        <div className="text-[9.5px] opacity-75 font-medium leading-tight text-center mt-0.5">{c.ar}</div>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {(isLoading || isPageLoading || (isDeliveredTab && isLoadingDelivered)) ? (
                  Array.from({ length: 8 }).map((_, rIdx) => {
                    const isEvenShipment = Math.floor(rIdx / 2) % 2 === 0;
                    return (
                      <tr
                        key={`skel_row_${rIdx}`}
                        className={`border-b border-slate-100 ${isEvenShipment ? 'bg-white' : 'bg-slate-50/40'}`}
                      >
                        {cols.map((c, cIdx) => {
                          const widthClass = c.k === 'sel' ? 'w-4'
                            : c.k === 'vol' ? 'w-8'
                              : c.k === 'shipNo' ? 'w-20'
                                : c.k === 'client' ? 'w-28'
                                  : c.k === 'bl' || c.k === 'booking' ? 'w-24'
                                    : c.k === 'line' ? 'w-24'
                                      : c.k === 'cntr' ? 'w-28'
                                        : c.k === 'status' ? 'w-20'
                                          : 'w-16';

                          return (
                            <td
                              key={`skel_${rIdx}_${c.k || cIdx}`}
                              className="py-2.5 px-2 text-center"
                              style={{ width: `${c.w}px`, minWidth: `${c.w}px` }}
                            >
                              <div
                                className={`h-4.5 rounded-lg bg-slate-200/70 animate-pulse mx-auto ${widthClass}`}
                                style={{
                                  animationDelay: `${(rIdx * 50) + (cIdx * 10)}ms`,
                                  opacity: 0.6 + ((rIdx % 3) * 0.15),
                                }}
                              />
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })
                ) : paginatedShipments.length === 0 ? (
                  <tr>
                    <td colSpan={cols.length} className="text-center py-12 text-slate-400">
                      No shipments available.
                    </td>
                  </tr>
                ) : (
                  paginatedShipments.flatMap((shipRows, shipIdx) => {
                    const rowSpan = shipRows.length;
                    const shipRef = shipRows[0]?._ref || `ship_${shipIdx}`;

                    const isShipmentEditing = !!editingShipments[shipRef];
                    const isSavingThisShipment = !!savingShipments[shipRef];

                    const renderedRows = shipRows.map((r, rIdx) => {
                      const isFirstRow = rIdx === 0;
                      const isHighlighted = highlightedShipRef && (shipRef === highlightedShipRef || r.shipNo === highlightedShipRef || isShipmentMatch(shipRows, highlightedShipRef));

                      const isPairFirst = !!(r._pairId && shipRows[rIdx + 1]?._pairId === r._pairId);
                      const isPairSecond = !!(r._pairId && shipRows[rIdx - 1]?._pairId === r._pairId);
                      const nextRow = shipRows[rIdx + 1];
                      const isDelivered = r.status === 'Delivered';
                      const canMergeWithNext = !isDelivered && !r._pairId && nextRow && !nextRow._pairId && is20Container(r.size) && is20Container(nextRow.size);

                      return (
                        <tr
                          key={r._rowId || `${shipIdx}_${rIdx}`}
                          data-ship-ref={shipRef}
                          data-ship-no={r.shipNo || ''}
                          data-op-id={r._operationId || ''}
                          data-bl={r.bl || ''}
                          data-booking={r.booking || ''}
                          id={isFirstRow ? `shipment-row-${shipRef}` : undefined}
                          tabIndex={isFirstRow ? -1 : undefined}
                          className={`outline-none transition-colors duration-500 ${isHighlighted ? 'bg-sky-100/70 ring-2 ring-sky-400 ring-inset font-medium' : ''
                            }`}
                        >
                          {cols.map((c) => {
                            const canUnmerge = c.canUnmerge === true;
                            const isMergedCol = canUnmerge ? (mergedCols[`${shipRef}_${c.k}`] === true) : (c.uniq === true);

                            // If merged across whole shipment, only render on first row with rowSpan
                            if (isMergedCol && !isFirstRow) {
                              return null;
                            }

                            // If pair merged, skip on second row
                            const isPairCol = PAIR_MERGE_COLS.includes(c.k) && !isMergedCol;
                            if (isPairCol && isPairSecond) {
                              return null;
                            }

                            const effectiveRowSpan = isMergedCol ? rowSpan : (isPairCol && isPairFirst ? 2 : 1);
                            const isPairMerged = isPairCol && isPairFirst;

                            let val = r[c.k] ?? '';
                            if (isMergedCol && (!val || /^[-—\s]+$/.test(String(val).trim()))) {
                              const found = shipRows.find(
                                (row) => row[c.k] && String(row[c.k]).trim() && !/^[-—\s]+$/.test(String(row[c.k]).trim())
                              );
                              if (found) {
                                val = found[c.k];
                              }
                            }
                            if (c.k === 'missDoc' && val && /^[-—\s]+$/.test(String(val).trim())) {
                              val = '';
                            }
                            if (c.k === 'bl' && !val && r.booking) val = r.booking;
                            if (c.k === 'reopenReason' && !val && r.reopenReason) val = r.reopenReason;
                            if (c.k === 'reopenedAt' && !val) val = r.reopenedAt || (r.reopenedAtUtc ? String(r.reopenedAtUtc).slice(0, 10) : '');
                            const isDelivered = r.status === 'Delivered';
                            const isShipmentEditing = !!editingShipments[shipRef];
                            const isSavingThisShipment = !!savingShipments[shipRef];

                            // By default, if shipment is NOT in edit mode OR is delivered OR is currently saving, fields are read-only
                            let isReadOnly = !isShipmentEditing || isDelivered || isSavingThisShipment;
                            let isDisabled = !isShipmentEditing || isDelivered || isSavingThisShipment;
                            let inputPlaceholder = '';

                            const isActiveClickable =
                              !isDeliveredTab &&
                              currentDir !== 'Deleted' &&
                              !isShipmentEditing &&
                              !isSavingThisShipment &&
                              !['actions', 'sel', 'status', 'updates'].includes(c.k);
                            const isShipmentLevelClick = isMergedCol || c.k === 'opEntered';
                            const handleCellDrawerClick = (e) => {
                              if (!isActiveClickable) return;
                              if (e?.target && e.target.closest('button, a, input[type="checkbox"]')) return;
                              const selText = window.getSelection ? String(window.getSelection() || '') : '';
                              if (selText.trim().length > 0) return;
                              openActiveDetailDrawer(shipRef, shipRows, r, isShipmentLevelClick);
                            };

                            const valStr = val !== null && val !== undefined ? String(val).trim() : '';
                            const nonEditableLabel = lang === 'ar' ? 'حقل غير قابل للتعديل' : 'Non-editable field';
                            const nonEditableTitle = valStr ? `${valStr} (${nonEditableLabel})` : nonEditableLabel;

                            let cellTitle = isDelivered
                              ? (valStr
                                ? `${valStr} (${lang === 'ar' ? 'العملية مسلّمة - Delivered' : 'Delivered'})`
                                : (lang === 'ar' ? 'العملية مسلّمة ولا يمكن تعديلها (Delivered)' : 'Delivered shipment'))
                              : !isShipmentEditing
                                ? (valStr
                                  ? `${valStr} (${lang === 'ar' ? 'انقر لعرض التفاصيل وإضافة تحديث' : 'Click to view details & add update'})`
                                  : (lang === 'ar' ? 'انقر لعرض التفاصيل وإضافة تحديث' : 'Click to view details & add update'))
                                : valStr;

                            if (currentDir === 'Export') {
                              // Booking No., Client, Shipping Line, POL are strictly non-editable
                              if (['booking', 'client', 'line', 'pol', 'vol', 'clrType', 'oper'].includes(c.k)) {
                                isReadOnly = true;
                                isDisabled = true;
                                cellTitle = nonEditableTitle;
                              }

                              // Clearance Type rules:
                              const clr = String(r.clrType || '').toUpperCase();
                              if (clr === 'BOSLA') {
                                // If BOSLA: Certificate Number is NOT allowed to be edited
                                if (c.k === 'cert') {
                                  isReadOnly = true;
                                  isDisabled = true;
                                  inputPlaceholder = 'غير مسموح للكتابة (BOSLA)';
                                  const boslaMsg = lang === 'ar' ? 'غير مسموح بالكتابة في رقم الشهادة لأن نوع التخليص بوصلة' : 'Not allowed to edit Certificate Number for BOSLA';
                                  cellTitle = valStr ? `${valStr} (${boslaMsg})` : boslaMsg;
                                }
                              } else if (clr === 'CERT') {
                                // If CERT: Customs is NOT allowed to be edited
                                if (c.k === 'customs') {
                                  isReadOnly = true;
                                  isDisabled = true;
                                  inputPlaceholder = 'غير مسموح للكتابة (CERT)';
                                  const certMsg = lang === 'ar' ? 'غير مسموح بالكتابة في الجمارك لأن نوع التخليص شهادة (CERT)' : 'Not allowed to edit Customs for CERT';
                                  cellTitle = valStr ? `${valStr} (${certMsg})` : certMsg;
                                }
                              }

                              // Shipment # is editable when in edit mode
                              if (c.k === 'shipNo') {
                                isReadOnly = !isShipmentEditing || isDelivered || isSavingThisShipment;
                                isDisabled = !isShipmentEditing || isDelivered || isSavingThisShipment;
                                if (isReadOnly && !isDelivered) {
                                  cellTitle = valStr
                                    ? `${valStr} (${lang === 'ar' ? 'انقر على "تعديل" لتعديل هذه الشحنة' : 'Click "Edit" to edit'})`
                                    : (lang === 'ar' ? 'انقر على زر "تعديل" لتعديل هذه الشحنة' : 'Click "Edit" to edit');
                                }
                              }
                            } else {
                              // Import direction immutable columns
                              const isImmutableCol = [
                                'client',
                                'line',
                                'bl',
                                'booking',
                                'pod',
                                'pol',
                                'pow',
                                'clrType',
                                'vol',
                                'oper',
                              ].includes(c.k);
                              if (isImmutableCol) {
                                isReadOnly = true;
                                isDisabled = true;
                                cellTitle = nonEditableTitle;
                              }
                            }

                            // Column: Reopen Reason
                            if (c.k === 'reopenReason') {
                              const displayReason = r.reopenReason || val || '';
                              return (
                                <td
                                  key={c.k}
                                  rowSpan={isMergedCol ? rowSpan : 1}
                                  style={{
                                    width: `${c.w}px`,
                                    minWidth: `${c.w}px`,
                                    verticalAlign: 'middle',
                                    padding: '4px 0',
                                  }}
                                >
                                  <div
                                    className={`cbox grp-${c.g}`}
                                    style={{
                                      width: '100%',
                                      minWidth: `${c.w - 12}px`,
                                      height: '34px',
                                      minHeight: '34px',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      padding: '0 8px',
                                    }}
                                  >
                                    {displayReason ? (
                                      <span
                                        className="text-xs font-semibold text-amber-900 bg-amber-50/90 border border-amber-200 px-2 py-0.5 rounded truncate max-w-full block"
                                        title={`سبب الفتح: ${displayReason}`}
                                      >
                                        {displayReason}
                                      </span>
                                    ) : (
                                      <span className="text-[11px] text-slate-400 select-none italic">—</span>
                                    )}
                                  </div>
                                </td>
                              );
                            }

                            // Column: Reopen Date
                            if (c.k === 'reopenedAt') {
                              const displayDate = r.reopenedAt || (r.reopenedAtUtc ? String(r.reopenedAtUtc).slice(0, 10) : '') || val || '';
                              return (
                                <td
                                  key={c.k}
                                  rowSpan={isMergedCol ? rowSpan : 1}
                                  style={{
                                    width: `${c.w}px`,
                                    minWidth: `${c.w}px`,
                                    verticalAlign: 'middle',
                                    padding: '4px 0',
                                  }}
                                >
                                  <div
                                    className={`cbox grp-${c.g}`}
                                    style={{
                                      width: '100%',
                                      minWidth: `${c.w - 12}px`,
                                      height: '34px',
                                      minHeight: '34px',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      padding: '0 8px',
                                    }}
                                  >
                                    {displayDate ? (
                                      <span
                                        className="text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 px-2 py-0.5 rounded font-mono"
                                        title={`تاريخ الفتح: ${displayDate}`}
                                      >
                                        {displayDate}
                                      </span>
                                    ) : (
                                      <span className="text-[11px] text-slate-400 select-none italic">—</span>
                                    )}
                                  </div>
                                </td>
                              );
                            }

                            // Column: Actions (Edit / Save / Cancel per shipment)
                            if (c.k === 'actions') {
                              const hasError = shipmentErrors[shipRef];
                              return (
                                <td
                                  key={c.k}
                                  rowSpan={rowSpan}
                                  style={{
                                    width: `${c.w}px`,
                                    minWidth: `${c.w}px`,
                                    verticalAlign: 'middle',
                                    textAlign: 'center',
                                    padding: '6px 4px',
                                  }}
                                >
                                  <div className="flex flex-col items-center justify-center gap-1.5 w-full">
                                    {isShipmentEditing ? (
                                      <>
                                        <button
                                          type="button"
                                          disabled={isSavingThisShipment}
                                          onClick={() => handleSaveShipmentAction(shipRef, shipRows)}
                                          className="inline-flex items-center justify-center gap-1 w-full px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm transition disabled:opacity-50 cursor-pointer"
                                          title="حفظ التعديلات في قاعدة البيانات"
                                        >
                                          {isSavingThisShipment ? (
                                            <Loader2 size={13} className="animate-spin" />
                                          ) : (
                                            <Save size={13} />
                                          )}
                                          <span>
                                            {isSavingThisShipment
                                              ? (lang === 'ar' ? 'جاري الحفظ...' : 'Saving...')
                                              : (lang === 'ar' ? 'حفظ' : 'Save')}
                                          </span>
                                        </button>
                                        {availableDrafts[shipRef] && (
                                          <div className="inline-flex items-center justify-between w-full rounded-lg bg-amber-50 text-amber-900 border border-amber-300 shadow-2xs overflow-hidden">
                                            <button
                                              type="button"
                                              disabled={isSavingThisShipment}
                                              onClick={() => handleRestoreDraft(shipRef)}
                                              className="inline-flex items-center justify-center gap-1 flex-1 py-1 px-1.5 text-[10px] font-bold hover:bg-amber-100 transition disabled:opacity-50 cursor-pointer"
                                              title={lang === 'ar' ? 'استرجاع التعديلات التي تم حفظها كمسودة سابقة' : 'Restore saved draft edits'}
                                            >
                                              <FileSpreadsheet size={11} className="text-amber-600 shrink-0" />
                                              <span className="truncate">{lang === 'ar' ? 'استرجاع المسودة' : 'Restore Draft'}</span>
                                            </button>
                                            <button
                                              type="button"
                                              disabled={isSavingThisShipment}
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                handleDiscardDraft(shipRef);
                                              }}
                                              className="p-1 text-amber-700 hover:text-rose-700 hover:bg-rose-100 transition cursor-pointer border-s border-amber-200"
                                              title={lang === 'ar' ? 'تجاهل وحذف المسودة' : 'Discard draft'}
                                            >
                                              <X size={11} />
                                            </button>
                                          </div>
                                        )}
                                        <button
                                          type="button"
                                          disabled={isSavingThisShipment}
                                          onClick={() => cancelEditingShipment(shipRef)}
                                          className="inline-flex items-center justify-center gap-1 w-full px-2 py-1 rounded-lg text-[11px] font-medium bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-300 transition disabled:opacity-50 cursor-pointer"
                                          title="إلغاء التعديلات واسترجاع القيم السابقة"
                                        >
                                          <X size={12} />
                                          <span>{lang === 'ar' ? 'إلغاء' : 'Cancel'}</span>
                                        </button>
                                        {hasError && (
                                          <div
                                            onClick={() => notify(`${lang === 'ar' ? 'خطأ أثناء الحفظ:' : 'Save error:'} ${hasError}`, 'error')}
                                            className="flex items-center justify-center gap-1 w-full px-1.5 py-1 rounded-md bg-rose-50 border border-rose-300 text-[10px] text-rose-700 font-semibold cursor-pointer hover:bg-rose-100 transition shadow-xs text-center"
                                            title={`${hasError} (انقر لرؤية التفاصيل كاملة)`}
                                          >
                                            <AlertTriangle size={11} className="text-rose-600 shrink-0" />
                                            <span className="truncate max-w-[80px]">{hasError}</span>
                                          </div>
                                        )}
                                      </>
                                    ) : isDelivered ? (
                                      canReopen ? (
                                        <button
                                          type="button"
                                          onClick={() => openReopenModal(shipRef, shipRows)}
                                          className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-300 hover:bg-amber-100 shadow-sm transition cursor-pointer"
                                          title={lang === 'ar' ? 'إعادة فتح هذه الشحنة المسلّمة لتصبح قابلة للتعديل مجدداً' : 'Reopen delivered shipment to allow editing'}
                                        >
                                          <Unlock size={13} />
                                          <span>{lang === 'ar' ? 'إعادة فتح' : 'Reopen'}</span>
                                        </button>
                                      ) : (
                                        <div
                                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-100 text-slate-500 border border-slate-200"
                                          title={lang === 'ar' ? 'العملية مُسلّمة. لا تملك صلاحية إعادة فتح العمليات' : 'Delivered. You do not have permission to reopen'}
                                        >
                                          <Lock size={12} />
                                          <span>{lang === 'ar' ? 'مُسلّم' : 'Delivered'}</span>
                                        </div>
                                      )
                                    ) : (shipRows[0]?._lockedByUserId && String(shipRows[0]._lockedByUserId).toLowerCase() !== String(user?.id || user?.userId || "").toLowerCase() && isLockActive(shipRows[0]._lockedAtUtc, 10)) ? (
                                      <div className="flex flex-col items-center gap-1.5 w-full">
                                        <button
                                          type="button"
                                          disabled={checkingLock[shipRef]}
                                          onClick={() => handleCheckAndEditShipment(shipRef, shipRows)}
                                          className="group inline-flex flex-col items-center justify-center gap-0.5 w-full px-2 py-1.5 rounded-lg text-[11px] font-semibold bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 hover:border-amber-400 shadow-2xs text-center transition cursor-pointer disabled:opacity-60"
                                          title={lang === "ar" ? "الشحنة مقفولة حالياً. انقر هنا للتحقق مما إذا كان زميلك قد انتهى والبدء في التعديل فوراً دون رفرش" : "Locked. Click to check if lock is free and start editing immediately"}
                                        >
                                          <div className="flex items-center gap-1 font-bold text-amber-800">
                                            {checkingLock[shipRef] ? (
                                              <RefreshCw size={12} className="animate-spin text-amber-600" />
                                            ) : (
                                              <Lock size={12} className="text-amber-600 group-hover:scale-110 transition" />
                                            )}
                                            <span>
                                              {checkingLock[shipRef]
                                                ? (lang === "ar" ? "جاري الفحص..." : "Checking...")
                                                : (lang === "ar" ? "قيد التعديل" : "Locked")}
                                            </span>
                                          </div>
                                          <span className="text-[10px] text-amber-700 truncate max-w-[90px] font-medium">
                                            {(shipRows[0] || r)._lockedByName || (lang === "ar" ? "مستخدم آخر" : "Other User")}
                                          </span>
                                          <span className="text-[9px] text-amber-600/90 font-normal underline decoration-dotted mt-0.5">
                                            {lang === "ar" ? "انقر للتحقق والبدء" : "Click to check and edit"}
                                          </span>
                                        </button>

                                        {canTakeOver && (
                                          <button
                                            type="button"
                                            onClick={() => handleTakeOverShipment(shipRef, shipRows)}
                                            className="inline-flex items-center justify-center gap-1 w-full px-2 py-1 rounded-lg text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 hover:border-indigo-300 shadow-2xs transition cursor-pointer"
                                            title={lang === "ar" ? "سحب القفل للبدء في التعديل بصفتك مدير" : "Take over lock as manager"}
                                          >
                                            <Unlock size={11} className="text-indigo-600" />
                                            <span>{lang === "ar" ? "فك القفل" : "Take Over"}</span>
                                          </button>
                                        )}
                                      </div>
                                    ) : (
                                      <div className="flex flex-col items-center gap-1.5 w-full">
                                        <button
                                          type="button"
                                          disabled={openingEdit[shipRef]}
                                          onClick={() => startEditingShipment(shipRef, shipRows)}
                                          className={`inline-flex items-center justify-center gap-1.5 w-full px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-sky-50 text-sky-700 border border-sky-300 hover:bg-sky-100 hover:border-sky-400 shadow-sm transition cursor-pointer ${openingEdit[shipRef] ? 'opacity-60 cursor-not-allowed' : ''
                                            }`}
                                          title={lang === "ar" ? "فتح وضع التعديل لهذه الشحنة" : "Edit shipment"}
                                        >
                                          {openingEdit[shipRef] ? (
                                            <Loader2 size={13} className="animate-spin text-sky-600" />
                                          ) : (
                                            <Edit3 size={13} />
                                          )}
                                          <span>{lang === "ar" ? "تعديل" : "Edit"}</span>
                                        </button>
                                        {canDelete && (
                                          <button
                                            type="button"
                                            onClick={() => openDeleteModal(shipRef, shipRows)}
                                            className="inline-flex items-center justify-center gap-1 w-full px-2 py-1 rounded-lg text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 hover:border-rose-300 shadow-2xs transition cursor-pointer"
                                            title={lang === "ar" ? "حذف هذه الشحنة ونقلها للمحذوفات" : "Delete shipment"}
                                          >
                                            <Trash2 size={12} className="text-rose-600" />
                                            <span>{lang === "ar" ? "حذف" : "Delete"}</span>
                                          </button>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                </td>
                              );
                            }

                            // 0.9 Column: Source (read-only badge)
                            if (c.k === 'source') {
                              return (
                                <td
                                  key={c.k}
                                  rowSpan={rowSpan}
                                  style={{
                                    width: `${c.w}px`,
                                    minWidth: `${c.w}px`,
                                    verticalAlign: 'middle',
                                    padding: '4px',
                                    textAlign: 'center',
                                  }}
                                >
                                  <SourceBadge source={r.source} lang={lang} />
                                </td>
                              );
                            }

                            // 1. Column: Operation / entered (Card matching User Image 1)
                            if (c.k === 'opEntered') {
                              return (
                                <td
                                  key={c.k}
                                  rowSpan={rowSpan}
                                  style={{
                                    width: `${c.w}px`,
                                    minWidth: `${c.w}px`,
                                    verticalAlign: 'middle',
                                    padding: '4px',
                                  }}
                                >
                                  <div
                                    onClick={handleCellDrawerClick}
                                    title={isActiveClickable ? (lang === 'ar' ? 'انقر لعرض تفاصيل الشحنة وإضافة تحديث' : 'Click to view shipment details & add update') : undefined}
                                    className={`flex flex-col items-center justify-center py-2 px-3 rounded-2xl border border-slate-200/90 bg-gradient-to-b from-white to-sky-50/40 shadow-sm text-center w-full min-h-[58px] ${isActiveClickable ? 'cursor-pointer hover:border-sky-400 hover:shadow-md transition-all' : ''}`}
                                  >
                                    <span className="text-[12px] font-semibold text-slate-700 tracking-tight leading-tight">
                                      {r._ref}
                                    </span>
                                    <span className="text-[10px] text-slate-500 my-0.5 leading-tight font-medium">
                                      {fmtEnteredDate(r._createdAtUtc)}
                                    </span>
                                    <span className="text-[12px] font-bold text-slate-900 leading-tight">
                                      {r.oper || r._createdByName || '—'}
                                    </span>
                                  </div>
                                </td>
                              );
                            }

                            // 1.1 Column: Delivered By
                            if (c.k === 'deliveredBy') {
                              let deliverer = r.deliveredBy || r.deliveredByName || r.deliveredByUserId || '';
                              if (user && (deliverer === user.id || deliverer === user.userId)) {
                                deliverer = currentUserName;
                              }
                              if (!deliverer || /^[0-9a-f]{8}-[0-9a-f]{4}/i.test(deliverer)) {
                                deliverer = r.deliveredByName || r._createdByName || r.oper || '—';
                              }
                              return (
                                <td
                                  key={c.k}
                                  rowSpan={rowSpan}
                                  style={{
                                    width: `${c.w}px`,
                                    minWidth: `${c.w}px`,
                                    verticalAlign: 'middle',
                                    padding: '4px',
                                    textAlign: 'center',
                                  }}
                                >
                                  <div
                                    className="flex items-center justify-center py-2 px-3 rounded-2xl border border-slate-200/90 bg-gradient-to-b from-white to-sky-50/40 shadow-xs text-center w-full min-h-[46px]"
                                    title={deliverer}
                                  >
                                    <span className="text-[12px] font-bold text-slate-800 leading-tight truncate">
                                      {deliverer}
                                    </span>
                                  </div>
                                </td>
                              );
                            }

                            // 1.2 Column: Delivered At
                            if (c.k === 'deliveredAt') {
                              const dateVal = fmtEnteredDate(r.deliveredAtUtc || r.deliveredAt);
                              return (
                                <td
                                  key={c.k}
                                  rowSpan={rowSpan}
                                  style={{
                                    width: `${c.w}px`,
                                    minWidth: `${c.w}px`,
                                    verticalAlign: 'middle',
                                    padding: '4px',
                                    textAlign: 'center',
                                  }}
                                >
                                  <div
                                    className="flex items-center justify-center py-2 px-2.5 rounded-2xl border border-slate-200/90 bg-gradient-to-b from-white to-sky-50/40 shadow-xs text-center w-full min-h-[46px]"
                                    title={dateVal || '—'}
                                  >
                                    <span className="text-[11px] font-semibold text-slate-600 leading-tight whitespace-nowrap">
                                      {dateVal || '—'}
                                    </span>
                                  </div>
                                </td>
                              );
                            }

                            // 2. Column: Select (Checkbox matching User Image 1)
                            if (c.k === 'sel') {
                              const isSelected = selectedOps.has(shipRef);
                              return (
                                <td
                                  key={c.k}
                                  rowSpan={rowSpan}
                                  style={{
                                    width: `${c.w}px`,
                                    minWidth: `${c.w}px`,
                                    verticalAlign: 'middle',
                                    textAlign: 'center',
                                  }}
                                >
                                  <div className="flex items-center justify-center w-full">
                                    <input
                                      type="checkbox"
                                      checked={isSelected}
                                      onChange={() => toggleSelectOp(shipRef)}
                                      className="w-4 h-4 rounded text-sky-600 border-slate-300 focus:ring-sky-500 cursor-pointer"
                                      title="تحديد العملية"
                                    />
                                  </div>
                                </td>
                              );
                            }

                            // 3. Column: Status (Always Merged per Shipment, Non-Unmergeable, Modern Custom Popover)
                            if (c.k === 'status') {
                              const isDeliveredStatus = r.status === 'Delivered';
                              const isMenuOpen = statusMenuOpenRef === shipRef;

                              return (
                                <td
                                  key={c.k}
                                  rowSpan={rowSpan}
                                  style={{
                                    width: `${c.w}px`,
                                    minWidth: `${c.w}px`,
                                    verticalAlign: 'middle',
                                    padding: '4px',
                                    textAlign: 'center',
                                  }}
                                >
                                  <div className="status-menu-container relative flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-2xl border border-slate-200/90 bg-gradient-to-b from-white to-sky-50/40 shadow-xs text-center w-full min-h-[46px]">
                                    {isDeliveredTab ? (
                                      /* In Delivered tab: display clean locked/delivered pill */
                                      <div
                                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-300 shadow-2xs select-none"
                                        title={lang === 'ar' ? 'العملية مسلّمة (Delivered)' : 'Delivered shipment'}
                                      >
                                        <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                                        <span>Delivered</span>
                                        <Lock size={12} className="text-emerald-600/80" />
                                      </div>
                                    ) : (
                                      /* In Import / Export: interactive custom pill dropdown */
                                      <>
                                        <button
                                          type="button"
                                          onClick={() => setStatusMenuOpenRef((prev) => (prev === shipRef ? null : shipRef))}
                                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold border transition shadow-2xs cursor-pointer select-none ${isDeliveredStatus
                                            ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100 hover:border-emerald-400'
                                            : 'bg-sky-50 text-sky-800 border-sky-300 hover:bg-sky-100 hover:border-sky-400'
                                            }`}
                                          title={lang === 'ar' ? 'تغيير حالة الشحنة' : 'Change status'}
                                        >
                                          <span
                                            className={`w-2 h-2 rounded-full ${isDeliveredStatus ? 'bg-emerald-500' : 'bg-sky-500 animate-pulse'
                                              }`}
                                          ></span>
                                          <span>{r.status || 'Open'}</span>
                                          <ChevronDown
                                            size={13}
                                            className={`transition-transform duration-150 ${isMenuOpen ? 'rotate-180' : ''
                                              } ${isDeliveredStatus ? 'text-emerald-600' : 'text-sky-600'}`}
                                          />
                                        </button>

                                        {/* Custom Floating Popover Menu (Zero native select styling) */}
                                        {isMenuOpen && (
                                          <div
                                            className="absolute top-full mt-1.5 z-50 w-36 bg-white rounded-2xl border border-slate-200/90 shadow-xl p-1.5 flex flex-col gap-1 text-xs font-semibold animate-in fade-in zoom-in-95"
                                            style={{ minWidth: '130px' }}
                                            onClick={(e) => e.stopPropagation()}
                                          >
                                            <button
                                              type="button"
                                              onClick={() => {
                                                handleStatusToggle(r._operationId || r._ref, 'Open');
                                              }}
                                              className={`flex items-center justify-between w-full px-3 py-2 rounded-xl transition text-left cursor-pointer ${!isDeliveredStatus
                                                ? 'bg-sky-50 text-sky-900 font-bold border border-sky-200'
                                                : 'text-slate-700 hover:bg-slate-50'
                                                }`}
                                            >
                                              <div className="flex items-center gap-2">
                                                <span className="w-2 h-2 rounded-full bg-sky-500"></span>
                                                <span>Open</span>
                                              </div>
                                              {!isDeliveredStatus && <CheckCircle2 size={13} className="text-sky-600" />}
                                            </button>

                                            <button
                                              type="button"
                                              onClick={() => {
                                                handleStatusToggle(r._operationId || r._ref, 'Delivered');
                                              }}
                                              className={`flex items-center justify-between w-full px-3 py-2 rounded-xl transition text-left cursor-pointer ${isDeliveredStatus
                                                ? 'bg-emerald-50 text-emerald-900 font-bold border border-emerald-200'
                                                : 'text-slate-700 hover:bg-slate-50'
                                                }`}
                                            >
                                              <div className="flex items-center gap-2">
                                                <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                                                <span>Delivered</span>
                                              </div>
                                              {isDeliveredStatus && <CheckCircle2 size={13} className="text-emerald-600" />}
                                            </button>
                                          </div>
                                        )}
                                      </>
                                    )}

                                    {/* Status History / Audit Log Trigger */}
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        openStatusHistoryModal(shipRef, shipRows);
                                      }}
                                      className="w-7 h-7 rounded-xl flex items-center justify-center text-slate-400 hover:text-sky-600 hover:bg-white hover:border-slate-200 transition border border-transparent shadow-2xs shrink-0 cursor-pointer"
                                      title={lang === 'ar' ? 'سجل وتاريخ تغيرات الحالة (Status History Timeline)' : 'Status History Timeline'}
                                    >
                                      <History size={14} />
                                    </button>
                                  </div>
                                </td>
                              );
                            }

                            // 3b. Column: Terminal (Editable dropdown list filtered by POD in Import / POL in Export)
                            if (c.k === 'terminal' && (currentDir === 'Import' || currentDir === 'Export')) {
                              const rowPortId = currentDir === 'Import' ? r.podId : r.polId;
                              const rowTerminalOptions = getTerminalsForPort(rowPortId);
                              const termMatch = (lookups.portTerminals || []).find(
                                (t) =>
                                  (r.terminalId && t.id === r.terminalId) ||
                                  ((!rowPortId || t.portId === rowPortId) &&
                                    ((t.name || '').toLowerCase().trim() === String(val || '').toLowerCase().trim() ||
                                      (t.code || '').toLowerCase().trim() === String(val || '').toLowerCase().trim() ||
                                      t.id === val))
                              );
                              const selectedTermVal = termMatch
                                ? (termMatch.code ? `${termMatch.name} (${termMatch.code})` : termMatch.name)
                                : (val || '');

                              return (
                                <td
                                  key={c.k}
                                  rowSpan={isMergedCol ? rowSpan : 1}
                                  style={{
                                    width: `${c.w}px`,
                                    minWidth: `${c.w}px`,
                                    verticalAlign: 'middle',
                                    padding: '4px 0',
                                  }}
                                >
                                  <div
                                    onClick={handleCellDrawerClick}
                                    title={cellTitle}
                                    className={`cbox grp-${c.g} ${isActiveClickable ? 'cursor-pointer hover:border-sky-400 hover:bg-sky-50/30 transition-all' : ''}`}
                                    style={{
                                      width: '100%',
                                      minWidth: `${c.w - 12}px`,
                                      height: '34px',
                                      minHeight: '34px',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                    }}
                                  >
                                    <div className={`w-full ${isActiveClickable ? 'pointer-events-none' : ''}`}>
                                      <SearchableSelect
                                        compact={true}
                                        value={selectedTermVal}
                                        disabled={isDisabled || (!rowPortId && rowTerminalOptions.length === 0)}
                                        allowCustom={true}
                                        title={cellTitle}
                                        placeholder={lang === 'ar' ? '-- اختر المحطة --' : 'Select Terminal'}
                                        options={rowTerminalOptions}
                                        onChange={(nextTerm, opt) => {
                                          const tObj = opt?.raw || opt?.item || (lookups.portTerminals || []).find(
                                            (t) =>
                                              (!rowPortId || t.portId === rowPortId) &&
                                              ((t.name || '').toLowerCase().trim() === String(nextTerm || '').toLowerCase().trim() ||
                                                (t.code || '').toLowerCase().trim() === String(nextTerm || '').toLowerCase().trim() ||
                                                t.id === nextTerm)
                                          );
                                          const finalName = tObj ? tObj.name : (nextTerm || '');
                                          const finalId = tObj ? tObj.id : null;
                                          if (isMergedCol) {
                                            handleMergedColChange(shipRows, 'terminal', finalName);
                                            handleMergedColChange(shipRows, 'terminalId', finalId);
                                          } else {
                                            onUpdateCell && onUpdateCell(currentDir, r._rowId, 'terminal', finalName);
                                            onUpdateCell && onUpdateCell(currentDir, r._rowId, 'terminalId', finalId);
                                          }
                                        }}
                                      />
                                    </div>
                                  </div>
                                </td>
                              );
                            }

                            // 4. Column: POD (Editable dropdown list)
                            if (c.k === 'pod' && currentDir === 'Export') {
                              const podMatch = (lookups.ports || []).find(
                                (p) => (p.name || '').toLowerCase().trim() === String(val || '').toLowerCase().trim() ||
                                  (p.code || '').toLowerCase().trim() === String(val || '').toLowerCase().trim() ||
                                  p.id === val ||
                                  (r.podId && p.id === r.podId)
                              );
                              const selectedPodVal = podMatch ? podMatch.name : (val || '');

                              return (
                                <td
                                  key={c.k}
                                  rowSpan={isMergedCol ? rowSpan : 1}
                                  style={{
                                    width: `${c.w}px`,
                                    minWidth: `${c.w}px`,
                                    verticalAlign: 'middle',
                                    padding: '4px 0',
                                  }}
                                >
                                  <div
                                    onClick={handleCellDrawerClick}
                                    title={cellTitle}
                                    className={`cbox grp-${c.g} ${isActiveClickable ? 'cursor-pointer hover:border-sky-400 hover:bg-sky-50/30 transition-all' : ''}`}
                                    style={{
                                      width: '100%',
                                      minWidth: `${c.w - 12}px`,
                                      height: '34px',
                                      minHeight: '34px',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                    }}
                                  >
                                    <div className={`w-full ${isActiveClickable ? 'pointer-events-none' : ''}`}>
                                      <SearchableSelect
                                        compact={true}
                                        value={selectedPodVal}
                                        disabled={isDisabled}
                                        allowCustom={true}
                                        title={cellTitle}
                                        placeholder="Select POD"
                                        options={portOptions}
                                        onChange={(nextPort, opt) => {
                                          const match = opt?.raw || opt?.item || (lookups.ports || []).find(
                                            (p) => (p.name || '').toLowerCase().trim() === String(nextPort || '').toLowerCase().trim() ||
                                              (p.code || '').toLowerCase().trim() === String(nextPort || '').toLowerCase().trim() ||
                                              p.id === nextPort
                                          );
                                          const finalName = match ? match.name : nextPort;
                                          const finalId = match ? match.id : null;
                                          if (isMergedCol) {
                                            handleMergedColChange(shipRows, 'pod', finalName);
                                            handleMergedColChange(shipRows, 'podId', finalId);
                                          } else {
                                            onUpdateCell && onUpdateCell(currentDir, r._rowId, 'pod', finalName);
                                            onUpdateCell && onUpdateCell(currentDir, r._rowId, 'podId', finalId);
                                          }
                                        }}
                                      />
                                    </div>
                                  </div>
                                </td>
                              );
                            }

                            // 5. Column: POW (Editable dropdown list)
                            if (c.k === 'pow' && currentDir === 'Export') {
                              const powMatch = (lookups.ports || []).find(
                                (p) => (p.name || '').toLowerCase().trim() === String(val || '').toLowerCase().trim() ||
                                  (p.code || '').toLowerCase().trim() === String(val || '').toLowerCase().trim() ||
                                  p.id === val ||
                                  (r.powId && p.id === r.powId)
                              );
                              const selectedPowVal = powMatch ? powMatch.name : (val || '');

                              return (
                                <td
                                  key={c.k}
                                  rowSpan={isMergedCol ? rowSpan : 1}
                                  style={{
                                    width: `${c.w}px`,
                                    minWidth: `${c.w}px`,
                                    verticalAlign: 'middle',
                                    padding: '4px 0',
                                  }}
                                >
                                  <div
                                    onClick={handleCellDrawerClick}
                                    title={cellTitle}
                                    className={`cbox grp-${c.g} ${isActiveClickable ? 'cursor-pointer hover:border-sky-400 hover:bg-sky-50/30 transition-all' : ''}`}
                                    style={{
                                      width: '100%',
                                      minWidth: `${c.w - 12}px`,
                                      height: '34px',
                                      minHeight: '34px',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                    }}
                                  >
                                    <div className={`w-full ${isActiveClickable ? 'pointer-events-none' : ''}`}>
                                      <SearchableSelect
                                        compact={true}
                                        value={selectedPowVal}
                                        disabled={isDisabled}
                                        allowCustom={true}
                                        title={cellTitle}
                                        placeholder={lang === 'ar' ? '-- اختياري --' : 'None (Optional)'}
                                        options={portOptions}
                                        onChange={(nextPow, opt) => {
                                          const pObj = opt?.raw || opt?.item || (lookups.ports || []).find(
                                            (p) => (p.name || '').toLowerCase().trim() === String(nextPow || '').toLowerCase().trim() ||
                                              (p.code || '').toLowerCase().trim() === String(nextPow || '').toLowerCase().trim() ||
                                              p.id === nextPow
                                          );
                                          const finalName = pObj ? pObj.name : nextPow;
                                          const finalId = pObj ? pObj.id : null;
                                          if (isMergedCol) {
                                            handleMergedColChange(shipRows, 'pow', finalName);
                                            handleMergedColChange(shipRows, 'powId', finalId);
                                          } else {
                                            onUpdateCell && onUpdateCell(currentDir, r._rowId, 'pow', finalName);
                                            onUpdateCell && onUpdateCell(currentDir, r._rowId, 'powId', finalId);
                                          }
                                        }}
                                      />
                                    </div>
                                  </div>
                                </td>
                              );
                            }

                            // 6. Column: CNTR Type (size - Dropdown list)
                            if (c.k === 'size') {
                              return (
                                <td
                                  key={c.k}
                                  rowSpan={effectiveRowSpan}
                                  style={{
                                    width: `${c.w}px`,
                                    minWidth: `${c.w}px`,
                                    verticalAlign: 'middle',
                                    padding: '4px 0',
                                  }}
                                >
                                  <div
                                    onClick={handleCellDrawerClick}
                                    title={cellTitle}
                                    className={`cbox grp-${c.g} flex flex-col items-center justify-center ${isActiveClickable ? 'cursor-pointer hover:border-sky-400 hover:bg-sky-50/30 transition-all' : ''}`}
                                    style={{
                                      width: '100%',
                                      minWidth: `${c.w - 12}px`,
                                      minHeight: '34px',
                                      padding: '2px',
                                    }}
                                  >
                                    <select
                                      value={normalizeContainerType(val)}
                                      disabled={isDisabled}
                                      onChange={(e) =>
                                        onUpdateCell && onUpdateCell(currentDir, r._rowId, 'size', e.target.value)
                                      }
                                      className={`w-full text-xs font-semibold bg-transparent outline-none px-1 truncate ${isActiveClickable ? 'pointer-events-none' : 'cursor-pointer'} ${!normalizeContainerType(val) ? 'text-slate-400 italic font-normal' : 'text-slate-700 font-semibold'
                                        }`}
                                      title="نوع ومقاس الحاوية (Container Type)"
                                    >
                                      <option value="" className="text-slate-400 font-normal">
                                        {lang === 'ar' ? '-- اختر نوع ومقاس الحاوية --' : '-- Select Type --'}
                                      </option>
                                      {CONTAINER_TYPES.map((ct) => (
                                        <option key={ct.value} value={ct.value}>
                                          {ct.label}
                                        </option>
                                      ))}
                                    </select>

                                    {canMergeWithNext && (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          if (!isShipmentEditing || isDisabled) {
                                            notify(
                                              lang === 'ar'
                                                ? 'يجب فتح وضع التعديل (Edit) للشحنة أولاً لدمج الحاويات'
                                                : 'Please enable edit mode first to merge containers',
                                              'warning'
                                            );
                                            return;
                                          }
                                          handleMergePair(shipRef, r._rowId, nextRow._rowId);
                                        }}
                                        className={`w-full mt-1 py-0.5 px-1 border rounded text-[10px] font-bold flex items-center justify-center gap-1 shadow-2xs transition-colors ${
                                          !isShipmentEditing || isDisabled
                                            ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed opacity-60'
                                            : 'bg-sky-50 hover:bg-sky-100 text-sky-700 hover:text-sky-900 border-sky-300 cursor-pointer'
                                        }`}
                                        title={
                                          !isShipmentEditing || isDisabled
                                            ? (lang === 'ar' ? 'يجب فتح وضع التعديل أولاً لدمج 2×20\'' : 'Enable edit mode first to merge 2x20\'')
                                            : (lang === 'ar' ? 'دمج الحاويتين على نفس الشاحنة (2×20\')' : 'Merge 2x20\' containers on same truck')
                                        }
                                      >
                                        <span>🔗</span>
                                        <span>{lang === 'ar' ? 'دمج 2×20\'' : 'Merge 2x20\''}</span>
                                      </button>
                                    )}

                                    {isPairFirst && (
                                      <div
                                        className={`w-full mt-1 flex items-center justify-between px-1.5 py-0.5 border rounded text-[9px] font-bold ${
                                          !isShipmentEditing || isDisabled
                                            ? 'bg-slate-50 border-slate-200 text-slate-500'
                                            : 'bg-sky-50 border-sky-200 text-sky-700'
                                        }`}
                                      >
                                        <span>🔗 {lang === 'ar' ? 'مدمجة 1/2' : 'Paired 1/2'}</span>
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            if (!isShipmentEditing || isDisabled) {
                                              notify(
                                                lang === 'ar'
                                                  ? 'يجب فتح وضع التعديل (Edit) للشحنة أولاً لفك دمج الحاويات'
                                                  : 'Please enable edit mode first to unmerge containers',
                                                'warning'
                                              );
                                              return;
                                            }
                                            handleUnmergePair(shipRef, r._pairId);
                                          }}
                                          className={`font-bold ml-1 ${
                                            !isShipmentEditing || isDisabled
                                              ? 'text-slate-400 hover:text-slate-500 cursor-not-allowed'
                                              : 'text-rose-600 hover:text-rose-800 cursor-pointer'
                                          }`}
                                          title={
                                            !isShipmentEditing || isDisabled
                                              ? (lang === 'ar' ? 'يجب فتح وضع التعديل أولاً لفك الدمج' : 'Enable edit mode first to unmerge')
                                              : (lang === 'ar' ? 'فك الدمج' : 'Unmerge')
                                          }
                                        >
                                          ✕
                                        </button>
                                      </div>
                                    )}

                                    {isPairSecond && (
                                      <div
                                        className={`w-full mt-1 flex items-center justify-between px-1.5 py-0.5 border rounded text-[9px] font-bold ${
                                          !isShipmentEditing || isDisabled
                                            ? 'bg-slate-50 border-slate-200 text-slate-500'
                                            : 'bg-sky-50 border-sky-200 text-sky-700'
                                        }`}
                                      >
                                        <span>🔗 {lang === 'ar' ? 'مدمجة 2/2' : 'Paired 2/2'}</span>
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            if (!isShipmentEditing || isDisabled) {
                                              notify(
                                                lang === 'ar'
                                                  ? 'يجب فتح وضع التعديل (Edit) للشحنة أولاً لفك دمج الحاويات'
                                                  : 'Please enable edit mode first to unmerge containers',
                                                'warning'
                                              );
                                              return;
                                            }
                                            handleUnmergePair(shipRef, r._pairId);
                                          }}
                                          className={`font-bold ml-1 ${
                                            !isShipmentEditing || isDisabled
                                              ? 'text-slate-400 hover:text-slate-500 cursor-not-allowed'
                                              : 'text-rose-600 hover:text-rose-800 cursor-pointer'
                                          }`}
                                          title={
                                            !isShipmentEditing || isDisabled
                                              ? (lang === 'ar' ? 'يجب فتح وضع التعديل أولاً لفك الدمج' : 'Enable edit mode first to unmerge')
                                              : (lang === 'ar' ? 'فك الدمج' : 'Unmerge')
                                          }
                                        >
                                          ✕
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                </td>
                              );
                            }

                            // 7. Column: Latest Updates (Append-only updates per container with modal popup)
                            if (c.k === 'updates') {
                              const rawUpdates = Array.isArray(r.updates) ? r.updates : [];
                              const containerUpdates = rawUpdates.filter(
                                (up) => !up.details || (!up.details.startsWith('Export container updated') && !up.details.startsWith('Import container updated'))
                              );
                              const latestUpdate = containerUpdates.length > 0 ? containerUpdates[0] : null;
                              const updatesCount = containerUpdates.length;

                              return (
                                <td
                                  key={c.k}
                                  rowSpan={effectiveRowSpan}
                                  style={{
                                    width: `${c.w}px`,
                                    minWidth: `${c.w}px`,
                                    verticalAlign: 'middle',
                                    padding: '4px 0',
                                  }}
                                >
                                  <div
                                    onClick={() => openUpdatesModal(r, shipRef)}
                                    className={`cbox grp-${c.g} cursor-pointer hover:border-sky-400 hover:shadow-md transition-all`}
                                    style={{
                                      width: '100%',
                                      minWidth: `${c.w - 12}px`,
                                      height: isPairMerged ? '76px' : '34px',
                                      minHeight: isPairMerged ? '76px' : '34px',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: updatesCount > 0 ? 'space-between' : 'center',
                                      padding: '0 8px',
                                    }}
                                    title="انقر لفتح وإضافة التحديثات (Append-only Updates)"
                                  >
                                    {updatesCount > 0 ? (
                                      <>
                                        <div className="flex items-center gap-1.5 min-w-0 flex-1 truncate">
                                          <span className="text-[11px] font-semibold text-slate-800 truncate">
                                            {latestUpdate.details}
                                          </span>
                                          <span className="text-[10px] text-slate-500 shrink-0 font-medium">
                                            {latestUpdate.createdByName || 'User'} · {fmtTimeOnly(latestUpdate.createdAtUtc)}
                                          </span>
                                        </div>
                                        <span className="shrink-0 ml-1.5 w-5 h-5 rounded-full bg-cyan-600 text-white text-[10px] font-bold flex items-center justify-center shadow-xs">
                                          {updatesCount}
                                        </span>
                                      </>
                                    ) : (
                                      <span className="text-[11px] text-slate-400 italic font-medium">
                                        No updates yet
                                      </span>
                                    )}
                                  </div>
                                </td>
                              );
                            }

                            // 8. Column: Transporter (trucker - Dropdown list from DB lookups with merge/unmerge support)
                            if (c.k === 'trucker') {
                              const truckerTitle = val ? `${val} (${lang === 'ar' ? 'مقاول النقل' : 'Transporter'})` : (lang === 'ar' ? 'مقاول النقل' : 'Transporter');
                              return (
                                <td
                                  key={c.k}
                                  rowSpan={effectiveRowSpan}
                                  title={truckerTitle}
                                  style={{
                                    width: `${c.w}px`,
                                    minWidth: `${c.w}px`,
                                    verticalAlign: 'middle',
                                    padding: '4px 0',
                                  }}
                                >
                                  <div
                                    onClick={handleCellDrawerClick}
                                    className={`cbox grp-${c.g} relative ${isActiveClickable ? 'cursor-pointer hover:border-sky-400 hover:bg-sky-50/30 transition-all' : ''}`}
                                    title={isActiveClickable ? cellTitle : truckerTitle}
                                    style={{
                                      width: '100%',
                                      minWidth: `${c.w - 12}px`,
                                      height: isPairMerged ? '76px' : '34px',
                                      minHeight: isPairMerged ? '76px' : '34px',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      paddingLeft: '6px',
                                      paddingRight: canUnmerge && isFirstRow ? '32px' : '6px',
                                    }}
                                  >
                                    {canUnmerge && isFirstRow && (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          toggleUnmerge(shipRef, c.k);
                                        }}
                                        className="unmerge-btn"
                                        title={isMergedCol ? (lang === 'ar' ? 'فصل الخانات حسب عدد الحاويات (Unmerge)' : 'Unmerge across containers') : (lang === 'ar' ? 'دمج الخانات (Merge)' : 'Merge across containers')}
                                      >
                                        {isMergedCol ? (
                                          /* Unmerge icon: Overlapping rectangles (Image 2) */
                                          <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6">
                                            <rect x="2" y="2" width="8" height="8" rx="1.5" />
                                            <rect x="6" y="6" width="8" height="8" rx="1.5" />
                                          </svg>
                                        ) : (
                                          /* Merge icon: 2x2 grid (Image 3) */
                                          <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6">
                                            <rect x="2" y="2" width="12" height="12" rx="1.5" />
                                            <line x1="8" y1="2" x2="8" y2="14" />
                                            <line x1="2" y1="8" x2="14" y2="8" />
                                          </svg>
                                        )}
                                      </button>
                                    )}

                                    <div className={`w-full ${isActiveClickable ? 'pointer-events-none' : ''}`}>
                                      <SearchableSelect
                                        compact={true}
                                        value={val}
                                        disabled={isDisabled || isReadOnly}
                                        placeholder={lang === 'ar' ? '-- اختر المقاول --' : 'Select Transporter'}
                                        options={transporterOptions}
                                        onChange={(selectedName, opt) => {
                                          const match = opt?.item || (lookups.transporters || []).find((t) => t.name === selectedName || t.id === selectedName);
                                          const truckerId = match ? match.id : null;
                                          if (isMergedCol) {
                                            handleMergedColChange(shipRows, 'trucker', selectedName);
                                            if (truckerId !== null && truckerId !== undefined) {
                                              handleMergedColChange(shipRows, 'truckerId', truckerId);
                                            }
                                          } else {
                                            onUpdateCell && onUpdateCell(currentDir, r._rowId, 'trucker', selectedName);
                                            if (truckerId !== null && truckerId !== undefined) {
                                              onUpdateCell && onUpdateCell(currentDir, r._rowId, 'truckerId', truckerId);
                                            }
                                          }
                                        }}
                                      />
                                    </div>
                                  </div>
                                </td>
                              );
                            }

                            // 8. Column: MOB (Driver phone number with automatic driver name autofill)
                            if (c.k === 'mob') {
                              return (
                                <td
                                  key={c.k}
                                  rowSpan={effectiveRowSpan}
                                  style={{
                                    width: `${c.w}px`,
                                    minWidth: `${c.w}px`,
                                    verticalAlign: 'middle',
                                    padding: '4px 0',
                                  }}
                                >
                                  <div
                                    onClick={handleCellDrawerClick}
                                    title={cellTitle}
                                    className={`cbox grp-${c.g} ${isActiveClickable ? 'cursor-pointer hover:border-sky-400 hover:bg-sky-50/30 transition-all' : ''}`}
                                    style={{
                                      width: '100%',
                                      minWidth: `${c.w - 12}px`,
                                      height: isPairMerged ? '76px' : '34px',
                                      minHeight: isPairMerged ? '76px' : '34px',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                    }}
                                  >
                                    <input
                                      type="text"
                                      value={val}
                                      readOnly={isReadOnly}
                                      disabled={isDisabled}
                                      placeholder="010..."
                                      onChange={(e) => handleMobChange(e.target.value, r._rowId)}
                                      title="أدخل رقم السائق وسينزل الاسم تلقائياً"
                                      style={{
                                        width: '100%',
                                        minWidth: `${c.w - 24}px`,
                                        textAlign: 'start',
                                        cursor: isActiveClickable ? 'pointer' : (isReadOnly ? 'not-allowed' : 'text'),
                                        pointerEvents: isActiveClickable ? 'none' : 'auto',
                                        opacity: isReadOnly ? 0.78 : 1,
                                      }}
                                    />
                                  </div>
                                </td>
                              );
                            }

                            // 8.1 Column: Car No. (car - with lookups from vehicles database)
                            if (c.k === 'car') {
                              return (
                                <td
                                  key={c.k}
                                  rowSpan={effectiveRowSpan}
                                  style={{
                                    width: `${c.w}px`,
                                    minWidth: `${c.w}px`,
                                    verticalAlign: 'middle',
                                    padding: '4px 0',
                                  }}
                                >
                                  <div
                                    onClick={handleCellDrawerClick}
                                    title={cellTitle}
                                    className={`cbox grp-${c.g} ${isActiveClickable ? 'cursor-pointer hover:border-sky-400 hover:bg-sky-50/30 transition-all' : ''}`}
                                    style={{
                                      width: '100%',
                                      minWidth: `${c.w - 12}px`,
                                      height: isPairMerged ? '76px' : '34px',
                                      minHeight: isPairMerged ? '76px' : '34px',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                    }}
                                  >
                                    <input
                                      type="text"
                                      list="vehicles-lookup-datalist"
                                      autoComplete="off"
                                      value={val}
                                      readOnly={isReadOnly}
                                      disabled={isDisabled}
                                      placeholder="رقم السيارة..."
                                      onChange={(e) => handleCarChange(e.target.value, r._rowId)}
                                      onBlur={(e) => checkDuplicateCarOn20(e.target.value, r._rowId)}
                                      title="أدخل رقم السيارة أو اختر من القائمة"
                                      style={{
                                        width: '100%',
                                        minWidth: `${c.w - 24}px`,
                                        textAlign: 'start',
                                        cursor: isActiveClickable ? 'pointer' : (isReadOnly ? 'not-allowed' : 'text'),
                                        pointerEvents: isActiveClickable ? 'none' : 'auto',
                                        opacity: isReadOnly ? 0.78 : 1,
                                        backgroundColor: isReadOnly ? 'transparent' : (isShipmentEditing ? '#ffffff' : 'transparent'),
                                        borderRadius: isReadOnly ? '0px' : '6px',
                                        padding: isReadOnly ? '2px 4px' : '4px 8px',
                                        border: isReadOnly ? '1px solid transparent' : '1px solid #bae6fd',
                                        color: isReadOnly ? '#334155' : '#0f172a',
                                      }}
                                    />
                                  </div>
                                </td>
                              );
                            }

                            // 8.2 Column: Driver Name (driver - with lookups from drivers database)
                            if (c.k === 'driver') {
                              return (
                                <td
                                  key={c.k}
                                  rowSpan={effectiveRowSpan}
                                  style={{
                                    width: `${c.w}px`,
                                    minWidth: `${c.w}px`,
                                    verticalAlign: 'middle',
                                    padding: '4px 0',
                                  }}
                                >
                                  <div
                                    onClick={handleCellDrawerClick}
                                    title={cellTitle}
                                    className={`cbox grp-${c.g} ${isActiveClickable ? 'cursor-pointer hover:border-sky-400 hover:bg-sky-50/30 transition-all' : ''}`}
                                    style={{
                                      width: '100%',
                                      minWidth: `${c.w - 12}px`,
                                      height: isPairMerged ? '76px' : '34px',
                                      minHeight: isPairMerged ? '76px' : '34px',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                    }}
                                  >
                                    <input
                                      type="text"
                                      list="drivers-lookup-datalist"
                                      autoComplete="off"
                                      value={val}
                                      readOnly={isReadOnly}
                                      disabled={isDisabled}
                                      placeholder="اسم السائق..."
                                      onChange={(e) => handleDriverChange(e.target.value, r._rowId)}
                                      title="أدخل اسم السائق أو اختر من القائمة"
                                      style={{
                                        width: '100%',
                                        minWidth: `${c.w - 24}px`,
                                        textAlign: 'start',
                                        cursor: isActiveClickable ? 'pointer' : (isReadOnly ? 'not-allowed' : 'text'),
                                        pointerEvents: isActiveClickable ? 'none' : 'auto',
                                        opacity: isReadOnly ? 0.78 : 1,
                                        backgroundColor: isReadOnly ? 'transparent' : (isShipmentEditing ? '#ffffff' : 'transparent'),
                                        borderRadius: isReadOnly ? '0px' : '6px',
                                        padding: isReadOnly ? '2px 4px' : '4px 8px',
                                        border: isReadOnly ? '1px solid transparent' : '1px solid #bae6fd',
                                        color: isReadOnly ? '#334155' : '#0f172a',
                                      }}
                                    />
                                  </div>
                                </td>
                              );
                            }

                            // 8.5 Column: Destination (dest - Dropdown from database lookups with merge/unmerge support)
                            if (c.k === 'dest') {
                              const destList = (lookups.destinations || []).map((d) => (typeof d === 'string' ? d : d.name));
                              const hasVal = !val || destList.some((opt) => opt.toLowerCase() === String(val).toLowerCase());

                              return (
                                <td
                                  key={c.k}
                                  rowSpan={isMergedCol ? rowSpan : 1}
                                  style={{
                                    width: `${c.w}px`,
                                    minWidth: `${c.w}px`,
                                    verticalAlign: 'middle',
                                    padding: '4px 0',
                                  }}
                                >
                                  <div
                                    onClick={handleCellDrawerClick}
                                    title={cellTitle}
                                    className={`cbox grp-${c.g} relative ${isActiveClickable ? 'cursor-pointer hover:border-sky-400 hover:bg-sky-50/30 transition-all' : ''}`}
                                    style={{
                                      width: '100%',
                                      minWidth: `${c.w - 12}px`,
                                      height: '34px',
                                      minHeight: '34px',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      paddingLeft: '6px',
                                      paddingRight: canUnmerge && isFirstRow ? '32px' : '6px',
                                    }}
                                  >
                                    {canUnmerge && isFirstRow && (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          toggleUnmerge(shipRef, c.k);
                                        }}
                                        className="unmerge-btn"
                                        title={isMergedCol ? 'فصل الخانات حسب عدد الحاويات (Unmerge)' : 'دمج الخانات (Merge)'}
                                      >
                                        {isMergedCol ? (
                                          <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6">
                                            <rect x="2" y="2" width="8" height="8" rx="1.5" />
                                            <rect x="6" y="6" width="8" height="8" rx="1.5" />
                                          </svg>
                                        ) : (
                                          <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6">
                                            <rect x="2" y="2" width="12" height="12" rx="1.5" />
                                            <line x1="8" y1="2" x2="8" y2="14" />
                                            <line x1="2" y1="8" x2="14" y2="8" />
                                          </svg>
                                        )}
                                      </button>
                                    )}

                                    <div className={`w-full ${isActiveClickable ? 'pointer-events-none' : ''}`}>
                                      <SearchableSelect
                                        compact={true}
                                        value={val}
                                        disabled={isDisabled || isReadOnly}
                                        allowCustom={true}
                                        placeholder={lang === 'ar' ? '-- اختر الوجهة --' : '-- Select Destination --'}
                                        options={destinationOptions}
                                        onChange={(selectedVal) => {
                                          if (isMergedCol) {
                                            handleMergedColChange(shipRows, c.k, selectedVal);
                                          } else {
                                            onUpdateCell && onUpdateCell(currentDir, r._rowId, c.k, selectedVal);
                                          }
                                        }}
                                      />
                                    </div>
                                  </div>
                                </td>
                              );
                            }

                            // 9. Generic Cell (including missDoc with merge/unmerge)
                            const isStrictlyMerged = isMergedCol && !canUnmerge && rowSpan > 1;
                            const cellHeight = isPairMerged ? 76 : (isStrictlyMerged ? Math.round(rowSpan * 24) : 34);

                            return (
                              <td
                                key={c.k}
                                rowSpan={effectiveRowSpan}
                                title={cellTitle}
                                style={{
                                  width: `${c.w}px`,
                                  minWidth: `${c.w}px`,
                                  verticalAlign: 'middle',
                                  padding: '4px 0',
                                }}
                              >
                                <div
                                  onClick={handleCellDrawerClick}
                                  className={`cbox grp-${c.g} relative ${isActiveClickable ? 'cursor-pointer hover:border-sky-400 hover:bg-sky-50/30 transition-all' : ''}`}
                                  title={cellTitle}
                                  style={{
                                    width: '100%',
                                    minWidth: `${c.w - 12}px`,
                                    height: `${cellHeight}px`,
                                    minHeight: `${cellHeight}px`,
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    paddingLeft: '6px',
                                    paddingRight: canUnmerge && isFirstRow ? '32px' : '6px',
                                    borderRadius: isStrictlyMerged ? '14px' : '11px',
                                    transition: 'height 0.2s ease, min-height 0.2s ease',
                                  }}
                                >
                                  {canUnmerge && isFirstRow && (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        toggleUnmerge(shipRef, c.k);
                                      }}
                                      className="unmerge-btn"
                                      title={isMergedCol ? 'فصل الخانات حسب عدد الحاويات (Unmerge)' : 'دمج الخانات (Merge)'}
                                    >
                                      {isMergedCol ? (
                                        /* Unmerge icon: Overlapping rectangles (Image 2) */
                                        <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6">
                                          <rect x="2" y="2" width="8" height="8" rx="1.5" />
                                          <rect x="6" y="6" width="8" height="8" rx="1.5" />
                                        </svg>
                                      ) : (
                                        /* Merge icon: 2x2 grid (Image 3) */
                                        <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6">
                                          <rect x="2" y="2" width="12" height="12" rx="1.5" />
                                          <line x1="8" y1="2" x2="8" y2="14" />
                                          <line x1="2" y1="8" x2="14" y2="8" />
                                        </svg>
                                      )}
                                    </button>
                                  )}

                                  {isReadOnly ? (
                                    <span
                                      dir="auto"
                                      className="truncate block w-full select-text text-xs leading-normal"
                                      title={cellTitle}
                                      style={{
                                        textAlign: isMergedCol ? 'center' : 'start',
                                        fontWeight: isMergedCol ? '600' : 'normal',
                                        color: '#334155',
                                        padding: '2px 4px',
                                      }}
                                    >
                                      {c.t === 'date'
                                        ? (val ? fmtDay(val) : '—')
                                        : c.t === 'time'
                                          ? (val ? fmtTime12(val) : '—')
                                          : (val !== '' && val !== null && val !== undefined ? String(val) : '—')}
                                    </span>
                                  ) : c.t === 'date' ? (
                                    <FastDateInput
                                      value={val}
                                      onChange={(nextVal) => {
                                        if (isReadOnly) return;
                                        if (isMergedCol) {
                                          handleMergedColChange(shipRows, c.k, nextVal);
                                        } else {
                                          onUpdateCell && onUpdateCell(currentDir, r._rowId, c.k, nextVal);
                                        }
                                      }}
                                      disabled={isDisabled}
                                      readOnly={isReadOnly}
                                      placeholder={inputPlaceholder}
                                      isMergedCol={isMergedCol}
                                      minWidth={c.w - 24}
                                      cellTitle={cellTitle}
                                    />
                                  ) : c.t === 'time' ? (
                                    <FastTimeInput
                                      value={val}
                                      onChange={(nextVal) => {
                                        if (isReadOnly) return;
                                        if (isMergedCol) {
                                          handleMergedColChange(shipRows, c.k, nextVal);
                                        } else {
                                          onUpdateCell && onUpdateCell(currentDir, r._rowId, c.k, nextVal);
                                        }
                                      }}
                                      disabled={isDisabled}
                                      readOnly={isReadOnly}
                                      placeholder={inputPlaceholder}
                                      isMergedCol={isMergedCol}
                                      minWidth={c.w - 24}
                                      cellTitle={cellTitle}
                                    />
                                  ) : (
                                    <input
                                      type="text"
                                      dir="auto"
                                      value={val !== null && val !== undefined ? val : ''}
                                      readOnly={isReadOnly}
                                      disabled={isDisabled}
                                      placeholder={inputPlaceholder}
                                      onChange={(e) => {
                                        if (isReadOnly) return;
                                        if (isMergedCol) {
                                          handleMergedColChange(shipRows, c.k, e.target.value);
                                        } else {
                                          onUpdateCell && onUpdateCell(currentDir, r._rowId, c.k, e.target.value);
                                        }
                                      }}
                                      title={cellTitle}
                                      style={{
                                        width: '100%',
                                        minWidth: `${c.w - 24}px`,
                                        textAlign: isMergedCol ? 'center' : 'start',
                                        fontWeight: isMergedCol ? '600' : 'normal',
                                        cursor: 'text',
                                        backgroundColor: '#ffffff',
                                        borderRadius: '6px',
                                        padding: '4px 8px',
                                        border: '1px solid #bae6fd',
                                        boxShadow: '0 1px 2px rgba(14, 165, 233, 0.15)',
                                        color: '#0f172a',
                                      }}
                                    />
                                  )}
                                </div>
                              </td>
                            );
                          })}
                        </tr>
                      );
                    });

                    if (shipIdx > 0) {
                      const spacerRow = (
                        <tr
                          key={`shipment_gap_${shipRef}_${shipIdx}`}
                          className="shipment-divider-row select-none pointer-events-none"
                          aria-hidden="true"
                        >
                          <td
                            colSpan={cols.length}
                            style={{
                              padding: 0,
                              height: '24px',
                              border: 'none',
                              background: 'transparent',
                            }}
                          >
                            <div
                              style={{
                                height: '24px',
                                display: 'flex',
                                alignItems: 'center',
                                padding: '0 4px',
                              }}
                            >
                              <div
                                style={{
                                  width: '100%',
                                  height: '2px',
                                  background: 'linear-gradient(90deg, #94a3b8 0%, #cbd5e1 20%, #e2e8f0 50%, #cbd5e1 80%, #94a3b8 100%)',
                                  borderRadius: '999px',
                                  opacity: 0.7,
                                }}
                              />
                            </div>
                          </td>
                        </tr>
                      );
                      return [spacerRow, ...renderedRows];
                    }

                    return renderedRows;
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Smart 2x20' Pair Confirmation Modal */}
      {pairPromptModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full border border-slate-100 p-6 text-slate-800">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-2xl bg-sky-100 text-sky-600 flex items-center justify-center text-xl shrink-0 shadow-xs">
                🔗
              </div>
              <div>
                <h3 className="font-bold text-base text-slate-900">
                  {lang === 'ar' ? 'دمج حاويتين 20\' على نفس الشاحنة' : 'Merge 2x20\' Containers'}
                </h3>
                <p className="text-xs text-slate-500 font-medium">
                  {lang === 'ar' ? 'اكتشاف ذكي لنفس رقم العربية' : 'Smart Truck Detection'}
                </p>
              </div>
            </div>

            <p className="text-sm text-slate-600 leading-relaxed mb-5">
              {lang === 'ar'
                ? `رقم السيارة (${pairPromptModal.carNo}) مسجل لحاوية أخرى مقاس 20' في نفس العملية (${pairPromptModal.row1.cntr || 'بدون رقم'}). هل تريد دمجهما معاً على نفس الشاحنة (تريلا واحدة)؟`
                : `Car No. (${pairPromptModal.carNo}) is already entered for another 20' container in this operation (${pairPromptModal.row1.cntr || 'no #'}) on this truck. Would you like to merge them?`}
            </p>

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setPairPromptModal(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                {lang === 'ar' ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={() => {
                  handleMergePair(pairPromptModal.shipRef, pairPromptModal.row1._rowId, pairPromptModal.row2._rowId);
                  setPairPromptModal(null);
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-sky-600 hover:bg-sky-700 shadow-md transition-all cursor-pointer flex items-center gap-1.5"
              >
                <span>🔗</span>
                <span>{lang === 'ar' ? 'نعم، ادمجهما معاً' : 'Yes, Merge Together'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. Updates Modal (Append-Only) matching user screenshots 2, 3, 4 */}
      {updatesModalOpen && activeUpdateRow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg border border-slate-100 overflow-hidden flex flex-col max-h-[90vh]">
            {/* Header */}
            <div className="flex items-center justify-between px-6 pt-6 pb-4">
              <h3 className="text-xl font-bold text-slate-800 tracking-tight">
                Updates — {activeUpdateRow.shipRef || activeUpdateRow.row?._ref || 'OPS'}
              </h3>
              <button
                type="button"
                onClick={() => setUpdatesModalOpen(false)}
                className="w-8 h-8 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center transition cursor-pointer text-lg"
                title="Close"
              >
                ✕
              </button>
            </div>

            {/* Input Form */}
            <div className="px-6 pb-3">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="Type the update and press Enter..."
                  value={newUpdateText}
                  onChange={(e) => setNewUpdateText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddUpdate();
                    }
                  }}
                  className="flex-1 rounded-xl border border-slate-300 px-4 py-2.5 text-sm text-slate-800 outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-100 placeholder:text-slate-400"
                />
                <button
                  type="button"
                  disabled={isSubmittingUpdate || !newUpdateText.trim()}
                  onClick={handleAddUpdate}
                  className="px-5 py-2.5 rounded-xl bg-[#0f4c81] hover:bg-[#0c3c66] text-white text-sm font-semibold transition disabled:opacity-40 disabled:cursor-not-allowed shrink-0 flex items-center gap-1 shadow-sm cursor-pointer"
                >
                  {isSubmittingUpdate ? (
                    <RefreshCw size={14} className="animate-spin" />
                  ) : (
                    '+ Add update'
                  )}
                </button>
              </div>
              <p className="text-xs text-slate-400 mt-2 font-medium">
                Will be recorded as <span className="font-semibold text-slate-600">{currentUserName}</span>
              </p>
            </div>

            {/* Updates List (Showing only manual user-created updates) */}
            <div className="px-6 pb-6 pt-2 overflow-y-auto flex-1 space-y-2.5">
              {(() => {
                const manualUpdates = (activeUpdateRow.row.updates || []).filter(
                  (up) =>
                    !up.details ||
                    (!up.details.startsWith('Export container updated') &&
                      !up.details.startsWith('Import container updated'))
                );

                if (manualUpdates.length === 0) {
                  return (
                    <div className="py-8 text-center text-sm text-slate-400 italic font-medium">
                      {lang === 'ar' ? 'لا توجد تحديثات يدوية حتى الآن' : 'No manual updates yet'}
                    </div>
                  );
                }

                return manualUpdates.map((up, idx) => {
                  const totalCount = manualUpdates.length;
                  const itemNumber = totalCount - idx;
                  const isLatest = idx === 0;

                  return (
                    <div
                      key={up.id || idx}
                      className="flex items-center justify-between p-3.5 rounded-2xl border border-slate-200/90 bg-white hover:border-slate-300 transition shadow-xs"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {/* Numbered badge */}
                        <div className="w-7 h-7 rounded-full bg-[#0f4c81] text-white font-bold text-xs flex items-center justify-center shrink-0">
                          {itemNumber}
                        </div>
                        <div className="flex flex-col min-w-0">
                          <span className="text-sm font-bold text-slate-900 leading-tight break-words">
                            {up.details}
                          </span>
                          <span className="text-[11px] text-slate-500 font-medium mt-1 leading-tight">
                            {fmtUpdateDateTime(up.createdAtUtc)} · <span className="text-slate-700 font-semibold">{up.createdByName || currentUserName}</span>
                          </span>
                        </div>
                      </div>

                      {/* Latest badge on the first item */}
                      {isLatest && (
                        <span className="ml-3 px-2.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700 text-[11px] font-semibold border border-emerald-200/70 shrink-0">
                          latest
                        </span>
                      )}
                    </div>
                  );
                });
              })()}
            </div>
          </div>
        </div>
      )}

      {/* 6. Reopen Operation Modal with Audit Logging */}
      {reopenModalOpen && reopenTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md border border-slate-100 overflow-hidden flex flex-col animate-in zoom-in-95 duration-150">
            {/* Header */}
            <div className="flex items-center justify-between px-6 pt-6 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full bg-amber-50 text-amber-700 flex items-center justify-center">
                  <Unlock size={17} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-800">
                    {lang === 'ar' ? 'إعادة فتح العملية المسلّمة' : 'Reopen Delivered Operation'}
                  </h3>
                  <span className="text-xs text-slate-400 font-medium">
                    {reopenTarget.shipmentNumber || reopenTarget.shipRef}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setReopenModalOpen(false)}
                className="w-8 h-8 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center transition cursor-pointer text-base"
              >
                ✕
              </button>
            </div>

            {/* Content */}
            <div className="p-6 space-y-4">
              <div className="p-3.5 bg-amber-50/80 border border-amber-200/70 rounded-2xl text-xs text-amber-900 leading-relaxed space-y-1">
                <div className="flex items-center gap-1.5 font-bold text-amber-950">
                  <AlertTriangle size={14} className="text-amber-600" />
                  <span>{lang === 'ar' ? 'تسجيل تدقيق أمني (Audit Trail)' : 'Security Audit Notice'}</span>
                </div>
                <p>
                  {lang === 'ar'
                    ? `سيتم تسجيل عملية فتح هذه الشحنة رسمياً في قاعدة البيانات باسمك (${currentUserName}) وتوثيق السبب ووقت الفتح بدقة.`
                    : `This reopen action will be officially audited with your name (${currentUserName}), timestamp, and reason.`}
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  {lang === 'ar' ? 'سبب إعادة فتح الشحنة (إجباري) *' : 'Reason for Reopening (Required) *'}
                </label>
                <textarea
                  rows={3}
                  value={reopenReason}
                  onChange={(e) => setReopenReason(e.target.value)}
                  placeholder={
                    lang === 'ar'
                      ? 'يرجى كتابة سبب إعادة فتح العملية بوضوح...'
                      : 'Please specify the exact operational reason for reopening...'
                  }
                  className="w-full rounded-xl border border-slate-300 p-3 text-xs text-slate-800 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-100 placeholder:text-slate-400"
                />
                {reopenError && (
                  <p className="text-xs text-rose-600 font-medium mt-1.5">
                    {reopenError}
                  </p>
                )}
              </div>
            </div>

            {/* Footer */}
            <div className="px-6 py-4 bg-slate-50/80 border-t border-slate-100 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={isSubmittingReopen}
                onClick={() => setReopenModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-200 transition cursor-pointer disabled:opacity-50"
              >
                {lang === 'ar' ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={isSubmittingReopen || !reopenReason.trim()}
                onClick={handleConfirmReopen}
                className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white shadow-sm transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
              >
                {isSubmittingReopen ? (
                  <RefreshCw size={13} className="animate-spin" />
                ) : (
                  <Unlock size={13} />
                )}
                <span>
                  {isSubmittingReopen
                    ? (lang === 'ar' ? 'جاري الفتح...' : 'Reopening...')
                    : (lang === 'ar' ? 'تأكيد إعادة الفتح' : 'Confirm Reopen')}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}


      {/* 6.5 Confirm Delete Operation Modal */}
      {deleteModalOpen && deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md border border-slate-100 overflow-hidden flex flex-col animate-in zoom-in-95 duration-150">
            {/* Header */}
            <div className="flex items-center justify-between px-6 pt-6 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                  <Trash2 size={20} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-800">
                    {lang === 'ar' ? 'تأكيد حذف العملية' : 'Confirm Delete Operation'}
                  </h3>
                  <span className="text-xs text-slate-400 font-medium">
                    {deleteTarget.shipNo || deleteTarget.blOrBooking || deleteTarget.shipRef}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDeleteModalOpen(false)}
                className="w-8 h-8 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center transition cursor-pointer text-base"
              >
                ✕
              </button>
            </div>

            {/* Content */}
            <div className="p-6 space-y-4">
              <div className="p-3.5 bg-rose-50/80 border border-rose-200/70 rounded-2xl text-xs text-rose-900 leading-relaxed space-y-1.5">
                <div className="flex items-center gap-1.5 font-bold text-rose-950">
                  <AlertTriangle size={15} className="text-rose-600 shrink-0" />
                  <span>{lang === 'ar' ? 'تنبيه نقل إلى سجل المحذوفات' : 'Move to Deleted Archive'}</span>
                </div>
                <p>
                  {lang === 'ar'
                    ? `هل أنت متأكد من حذف هذه الشحنة؟ سيتم نقلها إلى سجل المحذوفات وتوثيق اسمك (${currentUserName}) وتاريخ وساعة الحذف بدقة.`
                    : `Are you sure you want to delete this shipment? It will be moved to the Deleted archive with your name (${currentUserName}) and exact timestamp.`}
                </p>
              </div>

              {/* Target Details Card */}
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2 text-xs">
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 font-medium">{lang === 'ar' ? 'العملية / الشحنة:' : 'Shipment / BL:'}</span>
                  <span className="font-bold text-slate-800">{deleteTarget.blOrBooking || deleteTarget.shipRef}</span>
                </div>
                {deleteTarget.client && (
                  <div className="flex justify-between items-center">
                    <span className="text-slate-500 font-medium">{lang === 'ar' ? 'العميل:' : 'Client:'}</span>
                    <span className="font-semibold text-slate-700">{deleteTarget.client}</span>
                  </div>
                )}
                {deleteTarget.line && (
                  <div className="flex justify-between items-center">
                    <span className="text-slate-500 font-medium">{lang === 'ar' ? 'الخط الملاحي:' : 'Line:'}</span>
                    <span className="font-semibold text-slate-700">{deleteTarget.line}</span>
                  </div>
                )}
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 font-medium">{lang === 'ar' ? 'عدد الحاويات:' : 'Containers:'}</span>
                  <span className="font-bold text-rose-600">{deleteTarget.containersCount} {lang === 'ar' ? 'حاوية' : 'cntrs'}</span>
                </div>
              </div>

              {deleteError && (
                <p className="text-xs text-rose-600 font-medium bg-rose-50 p-2.5 rounded-xl border border-rose-200">
                  {deleteError}
                </p>
              )}
            </div>

            {/* Footer */}
            <div className="px-6 py-4 bg-slate-50/80 border-t border-slate-100 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={isSubmittingDelete}
                onClick={() => setDeleteModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-200 transition cursor-pointer disabled:opacity-50"
              >
                {lang === 'ar' ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={isSubmittingDelete}
                onClick={handleConfirmDelete}
                className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white shadow-sm transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
              >
                {isSubmittingDelete ? (
                  <RefreshCw size={13} className="animate-spin" />
                ) : (
                  <Trash2 size={13} />
                )}
                <span>
                  {isSubmittingDelete
                    ? (lang === 'ar' ? 'جاري الحذف...' : 'Deleting...')
                    : (lang === 'ar' ? 'نعم، حذف الشحنة' : 'Yes, Delete Shipment')}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Concurrency / Lock Conflict / Session Timeout Modal (Safely Preserves All User Edits) */}
      {conflictModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg border border-slate-100 overflow-hidden flex flex-col animate-in zoom-in-95 duration-150">
            {/* Header */}
            <div className="flex items-center justify-between px-6 pt-6 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                  <Lock size={20} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-800">
                    {lang === 'ar' ? 'تعارض في القفل أو انتهاء المهلة' : 'Lock Conflict or Session Timeout'}
                  </h3>
                  <span className="text-xs text-slate-500 font-medium">
                    {conflictModal.shipRef}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={handleDiscardConflictAndRefresh}
                className="text-slate-400 hover:text-slate-600 transition cursor-pointer"
                title={lang === 'ar' ? 'إغلاق وتحديث الشاشة' : 'Close and refresh'}
              >
                <X size={18} />
              </button>
            </div>

            {/* Body */}
            <div className="p-6 space-y-4">
              <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-start gap-2.5">
                <CheckCircle2 size={18} className="text-emerald-600 shrink-0 mt-0.5" />
                <div className="text-xs text-emerald-900">
                  <span className="font-bold">{lang === 'ar' ? 'بياناتك محفوظة بأمان:' : 'Your input is safe:'}</span>
                  <p className="mt-0.5 text-emerald-800">
                    {lang === 'ar'
                      ? 'جميع التعديلات التي قمت بكتابتها تم حفظ نسخة احتياطية منها كمسودة في متصفحك تلقائياً، وما زالت معروضة في شاشتك دون مسح أي حرف.'
                      : 'All edits you typed have been safely backed up as a local draft in your browser and remain intact in your screen.'}
                  </p>
                </div>
              </div>

              <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-2xl text-xs text-amber-900">
                <span className="font-bold">{lang === 'ar' ? 'سبب التنبيه:' : 'Reason:'} </span>
                <span>{conflictModal.errMsg || (lang === 'ar' ? 'انتهت مهلة التعديل (10 دقائق) أو قام مستخدم آخر بالقفل.' : 'Session timeout (10 min) or another user has locked the shipment.')}</span>
              </div>

              <p className="text-xs text-slate-600 leading-relaxed">
                {conflictModal.conflictType === 'LOCKED_BY_OTHER' || conflictModal.conflictType === 'MODIFIED_BY_OTHER'
                  ? (lang === 'ar'
                    ? 'تم حفظ جميع التعديلات التي كتبتها كمسودة احتياطية في متصفحك. يمكنك نسخ بياناتك كجدول إكسل، أو إلغاء التعديل وتحديث الشاشة لرؤية ما تم حفظه:'
                    : 'Your input has been safely backed up as a draft. You can copy as Excel table, or discard and refresh to view the latest saved data:')
                  : (lang === 'ar'
                    ? 'انتهت مهلة التعديل فقط دون أي تغييرات من مستخدم آخر. يمكنك تجديد القفل والحفظ فوراً، أو نسخ بياناتك كجدول إكسل:'
                    : 'Session timed out without other changes. You can renew the lock and save now, or copy your changes as Excel table:')}
              </p>
            </div>

            {/* Footer */}
            <div className="px-6 py-4 bg-slate-50/90 border-t border-slate-100 flex flex-wrap items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={handleCopyConflictData}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-white text-emerald-800 border border-emerald-300 hover:bg-emerald-50 transition cursor-pointer flex items-center gap-1.5 shadow-2xs"
                title={lang === 'ar' ? 'نسخ كل التعديلات كجدول إكسل جاهز للصق (Ctrl+V)' : 'Copy edited data as Excel-ready table (Ctrl+V)'}
              >
                <FileSpreadsheet size={14} className="text-emerald-600" />
                <span>{lang === 'ar' ? 'نسخ كجدول إكسل' : 'Copy as Excel Table'}</span>
              </button>

              <button
                type="button"
                onClick={handleDiscardConflictAndRefresh}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 transition cursor-pointer"
              >
                {conflictModal.conflictType === 'MODIFIED_BY_OTHER' || conflictModal.conflictType === 'LOCKED_BY_OTHER'
                  ? (lang === 'ar' ? 'إلغاء وتحديث لرؤية الجديد' : 'Discard & View Latest')
                  : (lang === 'ar' ? 'إلغاء واسترجاع من السيرفر' : 'Discard & Refresh')}
              </button>

              {conflictModal.conflictType !== 'LOCKED_BY_OTHER' && conflictModal.conflictType !== 'MODIFIED_BY_OTHER' && (
                <button
                  type="button"
                  disabled={isRetryingSave}
                  onClick={handleRetryLockAndSave}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-sky-600 hover:bg-sky-700 text-white shadow-sm transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                >
                  {isRetryingSave ? (
                    <RefreshCw size={13} className="animate-spin" />
                  ) : (
                    <Save size={13} />
                  )}
                  <span>{lang === 'ar' ? 'تجديد القفل وحفظ الآن' : 'Re-acquire & Save Now'}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 7. Containers Count Validation Modal (Keeps entered form inputs completely intact) */}
      {cntrErrorModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md border border-slate-100 overflow-hidden flex flex-col animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between px-6 pt-6 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                  <AlertTriangle size={20} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-800">
                    {lang === 'ar' ? 'تنبيه: عدد الحاويات إلزامي' : 'Container Count Required'}
                  </h3>
                  <span className="text-xs text-slate-400 font-medium">
                    Containers in this operation
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCntrErrorModal(false);
                  setTimeout(() => cntrCountInputRef.current?.focus(), 50);
                }}
                className="w-8 h-8 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 flex items-center justify-center transition cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-6 space-y-3 text-xs leading-relaxed text-slate-600">
              <p className="font-semibold text-slate-800 text-[13px]">
                {lang === 'ar'
                  ? 'لا يمكن إنشاء عملية بعدد حاويات صفر (0).'
                  : 'Cannot create an operation with 0 containers.'}
              </p>
              <p>
                {lang === 'ar'
                  ? 'تم الاحتفاظ بجميع البيانات التي أدخلتها (العميل، رقم البوليصة/البوكينج، الخط، الميناء، إلخ). يرجى فقط تحديد عدد الحاويات (من 1 إلى 200) ثم الضغط على "Create operation".'
                  : 'All your entered details (Client, Booking/BL, Shipping Line, Port, etc.) have been preserved. Please enter the container count (1–200) to proceed.'}
              </p>
            </div>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end">
              <button
                type="button"
                onClick={() => {
                  setCntrErrorModal(false);
                  setTimeout(() => {
                    cntrCountInputRef.current?.focus();
                    cntrCountInputRef.current?.select();
                  }, 50);
                }}
                className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-sky-600 hover:bg-sky-700 text-white shadow-sm transition cursor-pointer flex items-center gap-1.5"
              >
                <span>{lang === 'ar' ? 'تعديل عدد الحاويات الآن' : 'Set container count now'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 8. Operation Status History & Audit Log Slide-over Drawer / Modal */}
      {statusHistoryOpen && statusHistoryTarget && (
        <div
          className="fixed inset-0 z-[60] flex justify-end bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-200"
          onClick={() => setStatusHistoryOpen(false)}
        >
          <div
            className="w-full max-w-md h-full bg-white shadow-2xl flex flex-col border-s border-slate-200 animate-in slide-in-from-right duration-250 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drawer Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-gradient-to-r from-slate-50 via-white to-sky-50/30">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-sky-100/70 text-sky-700 border border-sky-200/80 flex items-center justify-center shrink-0 shadow-2xs">
                  <History size={20} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-800">
                    {lang === 'ar' ? 'سجل وتاريخ حالات الشحنة' : 'Operation Status History'}
                  </h3>
                  <p className="text-[11px] text-slate-400 font-medium">
                    {lang === 'ar' ? 'Audit Log & Lifecycle Timeline' : 'Audit Log & Lifecycle Timeline'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setStatusHistoryOpen(false)}
                className="w-8 h-8 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center transition cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {/* Operation Info Card */}
            <div className="px-6 py-3.5 bg-slate-50/80 border-b border-slate-100 flex items-center justify-between gap-3 text-xs">
              <div className="flex flex-col">
                <span className="text-[10.5px] text-slate-400 font-medium">
                  {lang === 'ar' ? 'الشحنة / البوليصة' : 'Shipment / BL'}
                </span>
                <span className="font-bold text-slate-800 tracking-wide text-xs">
                  {statusHistoryTarget.shipRef}
                </span>
              </div>

              {statusHistoryTarget.row?.client && (
                <div className="flex flex-col text-right">
                  <span className="text-[10.5px] text-slate-400 font-medium">
                    {lang === 'ar' ? 'العميل' : 'Client'}
                  </span>
                  <span className="font-bold text-slate-700 text-xs truncate max-w-[150px]">
                    {statusHistoryTarget.row.client}
                  </span>
                </div>
              )}

              <div className="flex flex-col items-end">
                <span className="text-[10.5px] text-slate-400 font-medium mb-0.5">
                  {lang === 'ar' ? 'الحالة الحالية' : 'Current'}
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${statusHistoryTarget.row?.status === 'Delivered'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                    : 'bg-sky-50 text-sky-800 border-sky-300'
                    }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${statusHistoryTarget.row?.status === 'Delivered' ? 'bg-emerald-500' : 'bg-sky-500'
                      }`}
                  ></span>
                  {statusHistoryTarget.row?.status || 'Open'}
                </span>
              </div>
            </div>

            {/* Drawer Body / Timeline */}
            <div className="flex-1 overflow-y-auto px-6 py-5">
              {isLoadingStatusHistory ? (
                <div className="py-20 flex flex-col items-center justify-center gap-3 text-slate-400">
                  <RefreshCw size={24} className="animate-spin text-sky-600" />
                  <span className="text-xs font-medium">
                    {lang === 'ar' ? 'جاري تحميل سجل الحالة...' : 'Loading status history...'}
                  </span>
                </div>
              ) : statusHistoryList.length === 0 ? (
                <div className="py-20 flex flex-col items-center justify-center gap-2 text-slate-400 text-xs text-center">
                  <Clock size={28} className="opacity-40" />
                  <span>{lang === 'ar' ? 'لا يوجد سجلات سابقة مسجلة' : 'No status history records found'}</span>
                </div>
              ) : (
                <div className="relative">
                  {/* Vertical connector line */}
                  <div
                    className="absolute top-4 bottom-4 w-0.5 bg-slate-200"
                    style={{ [lang === 'ar' ? 'right' : 'left']: '19px' }}
                  ></div>

                  <div className="space-y-6">
                    {statusHistoryList.map((item, idx) => {
                      const isDelivered = item.type === 'Delivered' || item.status === 'Delivered';
                      const isReopened = item.type === 'Reopened' || item.reason;
                      const isCreated = item.type === 'Created';

                      return (
                        <div
                          key={item.id || idx}
                          className="relative flex items-start gap-4 animate-in fade-in duration-200"
                        >
                          {/* Timeline Node Badge */}
                          <div
                            className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 z-10 shadow-xs border-2 transition ${isDelivered
                              ? 'bg-emerald-50 border-emerald-500 text-emerald-600'
                              : isReopened
                                ? 'bg-amber-50 border-amber-500 text-amber-600'
                                : 'bg-sky-50 border-sky-500 text-sky-600'
                              }`}
                          >
                            {isDelivered && <CheckCircle2 size={18} />}
                            {isReopened && <RotateCcw size={18} />}
                            {isCreated && <Plus size={18} />}
                            {!isDelivered && !isReopened && !isCreated && <Clock size={18} />}
                          </div>

                          {/* Event Card */}
                          <div className="flex-1 bg-slate-50/70 hover:bg-slate-50 border border-slate-200/80 rounded-2xl p-3.5 shadow-2xs transition">
                            <div className="flex items-center justify-between gap-2 mb-1.5">
                              <span
                                className={`text-xs font-bold ${isDelivered
                                  ? 'text-emerald-800'
                                  : isReopened
                                    ? 'text-amber-800'
                                    : 'text-sky-800'
                                  }`}
                              >
                                {item.title}
                              </span>
                              <span className="text-[10.5px] text-slate-400 font-medium shrink-0">
                                {fmtUpdateDateTime(item.timestamp) || (lang === 'ar' ? 'غير محدد' : 'Unknown')}
                              </span>
                            </div>

                            {/* User who performed the action */}
                            <div className="flex items-center gap-1.5 text-xs text-slate-600 mt-1">
                              <span className="text-slate-400 text-[11px]">
                                {lang === 'ar' ? 'بواسطة:' : 'By:'}
                              </span>
                              <span className="font-semibold text-slate-800 bg-white px-2 py-0.5 rounded-md border border-slate-200/60 shadow-2xs">
                                {(() => {
                                  const rawName = item.userName;
                                  if (!rawName) return currentUserName || (lang === 'ar' ? 'مستخدم النظام' : 'System User');
                                  const isGuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(rawName).trim());
                                  if (isGuid) {
                                    return statusHistoryTarget?.row?._createdByName || statusHistoryTarget?.row?.oper || currentUserName || 'Operations Team';
                                  }
                                  return rawName;
                                })()}
                              </span>
                            </div>

                            {/* Reopen Reason / Note Box */}
                            {item.reason && (
                              <div className="mt-2.5 p-2.5 rounded-xl bg-amber-50/90 border border-amber-200/80 text-[11.5px] text-amber-900 leading-relaxed">
                                <span className="font-bold block text-[11px] text-amber-800 mb-0.5">
                                  {lang === 'ar' ? 'سبب إعادة الفتح:' : 'Reopen Reason:'}
                                </span>
                                <span className="italic">"{item.reason}"</span>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Drawer Footer */}
            <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
              <span className="text-[11px] text-slate-400 flex items-center gap-1">
                <Lock size={12} className="text-slate-400" />
                {lang === 'ar' ? 'سجل غير قابل للتعديل (Audit Log)' : 'Immutable Audit Log'}
              </span>
              <button
                type="button"
                onClick={() => setStatusHistoryOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 shadow-2xs transition cursor-pointer"
              >
                {lang === 'ar' ? 'إغلاق' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 9. Deleted Operation Full Details Slide-over Drawer / Modal */}
      {viewDeletedDetailOp && (() => {
        const op = viewDeletedDetailOp;
        const isImport = op.operationType === 'Import' || op.operationType === 1;
        const refNum = isImport ? op.importDetails?.mblNumber : op.exportDetails?.bookingNumber;
        const portName = isImport
          ? (op.importDetails?.podName || op.importDetails?.podCode || '—')
          : (op.exportDetails?.polName || op.exportDetails?.polCode || '—');
        const terminalName = isImport
          ? (op.importDetails?.terminalName ? (op.importDetails?.terminalCode ? `${op.importDetails.terminalName} (${op.importDetails.terminalCode})` : op.importDetails.terminalName) : '—')
          : (op.exportDetails?.terminalName ? (op.exportDetails?.terminalCode ? `${op.exportDetails.terminalName} (${op.exportDetails.terminalCode})` : op.exportDetails.terminalName) : '—');
        const powName = !isImport ? (op.exportDetails?.powName || '—') : null;
        const clearanceType = !isImport ? (op.exportDetails?.clearanceType || '—') : null;
        const customs = !isImport ? (op.exportDetails?.customs || '—') : null;
        const containers = op.containers || [];

        return (
          <div
            className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-200"
            onClick={() => setViewDeletedDetailOp(null)}
          >
            <div
              className="w-full max-w-3xl h-full bg-white shadow-2xl flex flex-col border-s border-slate-200 animate-in slide-in-from-right duration-250 overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-gradient-to-r from-rose-50/50 via-white to-slate-50">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0 shadow-2xs">
                    <Trash2 size={20} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-slate-800">
                        {lang === 'ar' ? 'التفاصيل الكاملة للعملية غير النشطة' : 'Inactive Operation Full Details'}
                      </h3>
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${isImport
                          ? 'bg-sky-50 text-sky-700 border border-sky-200'
                          : 'bg-purple-50 text-purple-700 border border-purple-200'
                          }`}
                      >
                        {isImport ? 'Import' : 'Export'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 font-medium">
                      {op.shipmentNumber || refNum || op.id}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setViewDeletedDetailOp(null)}
                  className="w-8 h-8 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center transition cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              {/* Deletion Audit Banner */}
              <div className="px-6 py-3 bg-rose-50/70 border-b border-rose-100 flex items-center justify-between gap-3 text-xs flex-wrap">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse"></span>
                  <span className="text-slate-600">
                    {lang === 'ar' ? 'تم الإيقاف بواسطة:' : 'Inactive By:'}{' '}
                    <strong className="text-rose-900">{op.deletedByName || (lang === 'ar' ? 'مستخدم' : 'User')}</strong>
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-slate-500 text-[11px]">
                    <span>{lang === 'ar' ? 'تاريخ وساعة الإيقاف:' : 'Inactive At:'} </span>
                    <strong className="text-slate-700">{fmtUpdateDateTime(op.deletedAtUtc)}</strong>
                  </div>
                  <button
                    type="button"
                    onClick={() => openStatusHistoryForOp(op)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white hover:bg-sky-50 text-sky-700 border border-sky-200 text-xs font-semibold shadow-2xs transition cursor-pointer active:scale-95"
                    title={lang === 'ar' ? 'عرض سجل وتاريخ الحالات الزمني' : 'View Status History'}
                  >
                    <History size={12} className="text-sky-600" />
                    <span>{lang === 'ar' ? 'سجل الحالات' : 'Status History'}</span>
                  </button>
                </div>
              </div>

              {/* Body */}
              <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
                {/* 1. Operation Master Details Cards */}
                <div>
                  <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
                    <span className="w-1.5 h-3.5 bg-sky-600 rounded-full"></span>
                    <span>{lang === 'ar' ? 'بيانات الشحنة والعملية الأساسية' : 'Shipment & Master Info'}</span>
                  </h4>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                      <span className="text-[10px] text-slate-400 block font-medium">
                        {lang === 'ar' ? 'العميل' : 'Client'}
                      </span>
                      <span className="text-xs font-bold text-slate-800 truncate block" title={op.clientName}>
                        {op.clientName || '—'}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                      <span className="text-[10px] text-slate-400 block font-medium">
                        {lang === 'ar' ? 'الخط الملاحي' : 'Shipping Line'}
                      </span>
                      <span className="text-xs font-bold text-slate-800 truncate block" title={op.shippingLineName}>
                        {op.shippingLineName || '—'}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                      <span className="text-[10px] text-slate-400 block font-medium">
                        {lang === 'ar' ? 'البوليصة / البوكينج' : 'BL / Booking'}
                      </span>
                      <span className="text-xs font-bold text-slate-800 truncate block">
                        {refNum || '—'}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                      <span className="text-[10px] text-slate-400 block font-medium">
                        {lang === 'ar' ? 'رقم الشهادة' : 'Certificate No.'}
                      </span>
                      <span className="text-xs font-bold text-slate-800 truncate block">
                        {op.certificateNumber || '—'}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                      <span className="text-[10px] text-slate-400 block font-medium">
                        {lang === 'ar' ? (isImport ? 'ميناء الوصول (POD)' : 'ميناء الشحن (POL)') : 'Port'}
                      </span>
                      <span className="text-xs font-bold text-slate-800 truncate block">
                        {portName}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                      <span className="text-[10px] text-slate-400 block font-medium">
                        {lang === 'ar' ? 'المحطة (Terminal)' : 'Terminal'}
                      </span>
                      <span className="text-xs font-bold text-slate-800 truncate block" title={terminalName}>
                        {terminalName}
                      </span>
                    </div>

                    {!isImport && (
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                        <span className="text-[10px] text-slate-400 block font-medium">
                          {lang === 'ar' ? 'ميناء العبور (POW)' : 'POW'}
                        </span>
                        <span className="text-xs font-bold text-slate-800 truncate block">
                          {powName}
                        </span>
                      </div>
                    )}

                    {!isImport && (
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                        <span className="text-[10px] text-slate-400 block font-medium">
                          {lang === 'ar' ? 'نوع التخليص' : 'Clearance Type'}
                        </span>
                        <span className="text-xs font-bold text-slate-800 truncate block">
                          {clearanceType}
                        </span>
                      </div>
                    )}

                    {!isImport && customs && (
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                        <span className="text-[10px] text-slate-400 block font-medium">
                          {lang === 'ar' ? 'الجمارك' : 'Customs'}
                        </span>
                        <span className="text-xs font-bold text-slate-800 truncate block">
                          {customs}
                        </span>
                      </div>
                    )}

                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                      <span className="text-[10px] text-slate-400 block font-medium">
                        {lang === 'ar' ? 'تاريخ استلام الفواتير' : 'Invoices Rcv'}
                      </span>
                      <span className="text-xs font-semibold text-slate-700 block">
                        {op.invoicesReceivedDate ? String(op.invoicesReceivedDate).slice(0, 10) : '—'}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                      <span className="text-[10px] text-slate-400 block font-medium">
                        {lang === 'ar' ? 'المنشئ وتاريخ الإنشاء' : 'Created By & At'}
                      </span>
                      <span className="text-xs font-semibold text-slate-700 block truncate" title={`${op.createdByName || ''} - ${fmtEnteredDate(op.createdAtUtc)}`}>
                        {op.createdByName || '—'} · {fmtEnteredDate(op.createdAtUtc)}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                      <span className="text-[10px] text-slate-400 block font-medium">
                        {lang === 'ar' ? 'الحالة السابقة' : 'Status before inactive'}
                      </span>
                      <span className="text-xs font-bold text-slate-800 block">
                        {op.status || 'Open'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 2. Containers Table */}
                {isLoadingDeletedDetail ? (
                  <div className="space-y-3">
                    <div className="h-4 w-44 bg-slate-200/70 rounded-md animate-pulse mb-2" />
                    <div className="rounded-2xl border border-slate-200 overflow-hidden divide-y divide-slate-100 bg-white shadow-2xs">
                      {Array.from({ length: 3 }).map((_, idx) => (
                        <div key={`cntr_del_skel_${idx}`} className="p-3.5 flex items-center justify-between gap-4">
                          <div className="space-y-1.5 flex-1">
                            <div className="h-4 w-32 bg-slate-200/70 rounded animate-pulse" />
                            <div className="h-3 w-48 bg-slate-100 rounded animate-pulse" />
                          </div>
                          <div className="h-5 w-20 bg-slate-100 rounded-full animate-pulse" />
                          <div className="h-4 w-28 bg-slate-200/60 rounded animate-pulse" />
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <>
                    <div>
                      <div className="flex items-center justify-between mb-2.5">
                        <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                          <span className="w-1.5 h-3.5 bg-emerald-600 rounded-full"></span>
                          <span>{lang === 'ar' ? `تفاصيل الحاويات ورحلات النقل (${containers.length})` : `Containers & Trips (${containers.length})`}</span>
                        </h4>
                      </div>

                      {containers.length === 0 ? (
                        <div className="p-6 rounded-2xl bg-slate-50 text-center text-xs text-slate-400">
                          {lang === 'ar' ? 'لا توجد حاويات مسجلة في هذه العملية' : 'No containers recorded in this operation'}
                        </div>
                      ) : (
                        <div className="overflow-x-auto rounded-2xl border border-slate-200/90 shadow-2xs">
                          <table className="w-full text-xs text-start border-collapse">
                            <thead>
                              <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold text-[11px]">
                                <th className="py-2.5 px-3 text-start">#</th>
                                <th className="py-2.5 px-3 text-start">{lang === 'ar' ? 'رقم الحاوية والنوع' : 'Container & Type'}</th>
                                <th className="py-2.5 px-3 text-start">{lang === 'ar' ? 'مكان التحميل / التعتيق' : 'Destination'}</th>
                                <th className="py-2.5 px-3 text-start">{lang === 'ar' ? 'مقاول النقل' : 'Transporter'}</th>
                                <th className="py-2.5 px-3 text-start">{lang === 'ar' ? 'السيارة والسائق' : 'Car & Driver'}</th>
                                <th className="py-2.5 px-3 text-start">{lang === 'ar' ? 'تاريخ الوصول' : 'Actual Arrival'}</th>
                                <th className="py-2.5 px-3 text-start">{lang === 'ar' ? 'الخروج من بوابة العميل' : 'Gate Out'}</th>
                                <th className="py-2.5 px-3 text-start">{lang === 'ar' ? 'المستندات الناقصة' : 'Missing Docs'}</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {containers.map((c, cIdx) => (
                                <tr key={c.id || cIdx} className="hover:bg-slate-50/60 transition-colors">
                                  <td className="py-2.5 px-3 font-semibold text-slate-500">
                                    {c.ordinal || cIdx + 1}
                                  </td>
                                  <td className="py-2.5 px-3">
                                    <div className="font-bold text-slate-900 font-mono">
                                      {c.containerNumber || '—'}
                                    </div>
                                    <div className="text-[10px] text-slate-500">
                                      {c.containerType || '—'}
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-3 font-medium text-slate-700">
                                    {c.destination || '—'}
                                  </td>
                                  <td className="py-2.5 px-3 font-medium text-slate-700">
                                    {c.transporterName || '—'}
                                  </td>
                                  <td className="py-2.5 px-3">
                                    <div className="font-semibold text-slate-800">
                                      {c.carNumber || '—'}
                                    </div>
                                    <div className="text-[10.5px] text-slate-500">
                                      {c.driverName || '—'} {c.driverMobileNumber ? `(${c.driverMobileNumber})` : ''}
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-3 text-slate-600 text-[11px]">
                                    {c.actualArrivalDate ? `${String(c.actualArrivalDate).slice(0, 10)} ${c.actualArrivalTime || ''}` : '—'}
                                  </td>
                                  <td className="py-2.5 px-3 text-slate-600 text-[11px]">
                                    {c.gateOutDate ? `${String(c.gateOutDate).slice(0, 10)} ${c.gateOutTime || ''}` : '—'}
                                  </td>
                                  <td className="py-2.5 px-3 text-slate-600 text-[11px]">
                                    {c.missingDocs ? (
                                      <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 font-semibold text-[10.5px]">
                                        {c.missingDocs}
                                      </span>
                                    ) : '—'}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>

                    {/* 3. Container Updates Section if any container has updates */}
                    {containers.some((c) => c.updates && c.updates.length > 0) && (
                      <div>
                        <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
                          <span className="w-1.5 h-3.5 bg-purple-600 rounded-full"></span>
                          <span>{lang === 'ar' ? 'سجل تحديثات الحاويات (Container Updates)' : 'Container Updates Log'}</span>
                        </h4>
                        <div className="space-y-2">
                          {containers.flatMap((c) =>
                            (c.updates || []).map((u, uIdx) => (
                              <div key={u.id || `${c.id}_${uIdx}`} className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-xs flex items-start justify-between gap-3">
                                <div>
                                  <div className="flex items-center gap-2 mb-1">
                                    <span className="font-mono font-bold text-slate-800">{c.containerNumber}</span>
                                    <span className="text-[10.5px] text-slate-400">· {fmtUpdateDateTime(u.createdAtUtc)}</span>
                                  </div>
                                  <p className="text-slate-700 leading-relaxed">{u.details}</p>
                                </div>
                                <span className="text-[10.5px] font-semibold text-slate-500 bg-white px-2 py-0.5 rounded border border-slate-200 shrink-0">
                                  {u.createdByName || 'User'}
                                </span>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Footer */}
              <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
                <span className="text-[11px] text-slate-400 flex items-center gap-1">
                  <Lock size={12} className="text-slate-400" />
                  {lang === 'ar' ? 'أرشيف العمليات غير النشطة (Read-Only Archive)' : 'Read-Only Inactive Archive'}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openStatusHistoryForOp(op)}
                    className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-sky-50 hover:bg-sky-100 text-sky-900 border border-sky-200 shadow-2xs transition cursor-pointer flex items-center gap-1.5"
                  >
                    <History size={12} className="text-sky-700" />
                    <span>{lang === 'ar' ? 'سجل وتاريخ الحالات' : 'Status History'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewDeletedDetailOp(null)}
                    className="px-5 py-2 rounded-xl text-xs font-semibold bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 shadow-2xs transition cursor-pointer"
                  >
                    {lang === 'ar' ? 'إغلاق' : 'Close'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Slide-over Full Details Drawer for Delivered Operations (Loaded On Demand via Lazy Load) */}
      {viewDeliveredDetailOp && (() => {
        const op = viewDeliveredDetailOp;
        const isImport = op.operationType === 'Import' || op.operationType === 1;
        const refNum = isImport ? op.importDetails?.mblNumber : op.exportDetails?.bookingNumber;
        const portName = isImport
          ? (op.importDetails?.podName || op.importDetails?.podCode || '—')
          : (op.exportDetails?.polName || op.exportDetails?.polCode || '—');
        const terminalName = isImport
          ? (op.importDetails?.terminalName ? (op.importDetails?.terminalCode ? `${op.importDetails.terminalName} (${op.importDetails.terminalCode})` : op.importDetails.terminalName) : '—')
          : (op.exportDetails?.terminalName ? (op.exportDetails?.terminalCode ? `${op.exportDetails.terminalName} (${op.exportDetails.terminalCode})` : op.exportDetails.terminalName) : '—');
        const powName = !isImport ? (op.exportDetails?.powName || '—') : null;
        const clearanceType = !isImport ? (op.exportDetails?.clearanceType || '—') : null;
        const customs = !isImport ? (op.exportDetails?.customs || '—') : null;
        const containers = op.containers || [];

        return (
          <div
            className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-200"
            onClick={() => setViewDeliveredDetailOp(null)}
          >
            <div
              className="w-full max-w-3xl h-full bg-white shadow-2xl flex flex-col border-s border-slate-200 animate-in slide-in-from-right duration-250 overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-gradient-to-r from-emerald-50/50 via-white to-slate-50">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 shadow-2xs">
                    <CheckCircle2 size={20} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-slate-800">
                        {lang === 'ar' ? 'التفاصيل الكاملة للعملية المسلّمة' : 'Delivered Operation Full Details'}
                      </h3>
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${isImport
                          ? 'bg-sky-50 text-sky-700 border border-sky-200'
                          : 'bg-purple-50 text-purple-700 border border-purple-200'
                          }`}
                      >
                        {isImport ? 'Import' : 'Export'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 font-medium">
                      {op.shipmentNumber || refNum || op.id}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setViewDeliveredDetailOp(null)}
                  className="w-8 h-8 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center transition cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              {/* Delivery Audit Banner */}
              <div className="px-6 py-3 bg-emerald-50/70 border-b border-emerald-100 flex items-center justify-between gap-3 text-xs flex-wrap">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                  <span className="text-slate-600">
                    {lang === 'ar' ? 'تم التسليم بواسطة:' : 'Delivered By:'}{' '}
                    <strong className="text-emerald-900">{op.deliveredByName || (lang === 'ar' ? 'مستخدم' : 'User')}</strong>
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-slate-500 text-[11px]">
                    <span>{lang === 'ar' ? 'تاريخ وساعة التسليم:' : 'Delivered At:'} </span>
                    <strong className="text-slate-700">{fmtUpdateDateTime(op.deliveredAtUtc)}</strong>
                  </div>
                  <button
                    type="button"
                    onClick={() => openStatusHistoryForOp(op)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white hover:bg-sky-50 text-sky-700 border border-sky-200 text-xs font-semibold shadow-2xs transition cursor-pointer active:scale-95"
                    title={lang === 'ar' ? 'عرض سجل وتاريخ الحالات الزمني' : 'View Status History'}
                  >
                    <History size={12} className="text-sky-600" />
                    <span>{lang === 'ar' ? 'سجل الحالات' : 'Status History'}</span>
                  </button>
                </div>
              </div>

              {/* Body */}
              <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
                {/* 1. Operation Master Details Cards */}
                <div>
                  <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
                    <span className="w-1.5 h-3.5 bg-emerald-600 rounded-full"></span>
                    <span>{lang === 'ar' ? 'بيانات الشحنة والعملية الأساسية' : 'Shipment & Master Info'}</span>
                  </h4>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                      <span className="text-[10px] text-slate-400 block font-medium">
                        {lang === 'ar' ? 'العميل' : 'Client'}
                      </span>
                      <span className="text-xs font-bold text-slate-800 truncate block" title={op.clientName}>
                        {op.clientName || '—'}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                      <span className="text-[10px] text-slate-400 block font-medium">
                        {lang === 'ar' ? 'الخط الملاحي' : 'Shipping Line'}
                      </span>
                      <span className="text-xs font-bold text-slate-800 truncate block" title={op.shippingLineName}>
                        {op.shippingLineName || '—'}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                      <span className="text-[10px] text-slate-400 block font-medium">
                        {lang === 'ar' ? 'البوليصة / البوكينج' : 'BL / Booking'}
                      </span>
                      <span className="text-xs font-bold text-slate-800 truncate block">
                        {refNum || '—'}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                      <span className="text-[10px] text-slate-400 block font-medium">
                        {lang === 'ar' ? 'رقم الشهادة' : 'Certificate No.'}
                      </span>
                      <span className="text-xs font-bold text-slate-800 truncate block">
                        {op.certificateNumber || '—'}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                      <span className="text-[10px] text-slate-400 block font-medium">
                        {lang === 'ar' ? (isImport ? 'ميناء الوصول (POD)' : 'ميناء الشحن (POL)') : 'Port'}
                      </span>
                      <span className="text-xs font-bold text-slate-800 truncate block">
                        {portName}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                      <span className="text-[10px] text-slate-400 block font-medium">
                        {lang === 'ar' ? 'المحطة (Terminal)' : 'Terminal'}
                      </span>
                      <span className="text-xs font-bold text-slate-800 truncate block" title={terminalName}>
                        {terminalName}
                      </span>
                    </div>

                    {!isImport && (
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                        <span className="text-[10px] text-slate-400 block font-medium">
                          {lang === 'ar' ? 'ميناء العبور (POW)' : 'POW'}
                        </span>
                        <span className="text-xs font-bold text-slate-800 truncate block">
                          {powName}
                        </span>
                      </div>
                    )}

                    {!isImport && (
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                        <span className="text-[10px] text-slate-400 block font-medium">
                          {lang === 'ar' ? 'نوع التخليص' : 'Clearance Type'}
                        </span>
                        <span className="text-xs font-bold text-slate-800 truncate block">
                          {clearanceType}
                        </span>
                      </div>
                    )}

                    {!isImport && customs && (
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                        <span className="text-[10px] text-slate-400 block font-medium">
                          {lang === 'ar' ? 'الجمارك' : 'Customs'}
                        </span>
                        <span className="text-xs font-bold text-slate-800 truncate block">
                          {customs}
                        </span>
                      </div>
                    )}

                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                      <span className="text-[10px] text-slate-400 block font-medium">
                        {lang === 'ar' ? 'تاريخ استلام الفواتير' : 'Invoices Rcv'}
                      </span>
                      <span className="text-xs font-semibold text-slate-700 block">
                        {op.invoicesReceivedDate ? String(op.invoicesReceivedDate).slice(0, 10) : '—'}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                      <span className="text-[10px] text-slate-400 block font-medium">
                        {lang === 'ar' ? 'المنشئ وتاريخ الإنشاء' : 'Created By & At'}
                      </span>
                      <span className="text-xs font-semibold text-slate-700 block truncate" title={`${op.createdByName || ''} - ${fmtEnteredDate(op.createdAtUtc)}`}>
                        {op.createdByName || '—'} · {fmtEnteredDate(op.createdAtUtc)}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                      <span className="text-[10px] text-slate-400 block font-medium">
                        {lang === 'ar' ? 'الحالة' : 'Status'}
                      </span>
                      <span className="text-xs font-bold text-emerald-700 block">
                        Delivered
                      </span>
                    </div>
                  </div>
                </div>

                {/* 2. Containers Table */}
                {isLoadingDeliveredDetail ? (
                  <div className="space-y-3">
                    <div className="h-4 w-44 bg-slate-200/70 rounded-md animate-pulse mb-2" />
                    <div className="rounded-2xl border border-slate-200 overflow-hidden divide-y divide-slate-100 bg-white shadow-2xs">
                      {Array.from({ length: 3 }).map((_, idx) => (
                        <div key={`cntr_deliv_skel_${idx}`} className="p-3.5 flex items-center justify-between gap-4">
                          <div className="space-y-1.5 flex-1">
                            <div className="h-4 w-32 bg-slate-200/70 rounded animate-pulse" />
                            <div className="h-3 w-48 bg-slate-100 rounded animate-pulse" />
                          </div>
                          <div className="h-5 w-20 bg-slate-100 rounded-full animate-pulse" />
                          <div className="h-4 w-28 bg-slate-200/60 rounded animate-pulse" />
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <>
                    <div>
                      <div className="flex items-center justify-between mb-2.5">
                        <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                          <span className="w-1.5 h-3.5 bg-emerald-600 rounded-full"></span>
                          <span>{lang === 'ar' ? `تفاصيل الحاويات ورحلات النقل (${containers.length})` : `Containers & Trips (${containers.length})`}</span>
                        </h4>
                      </div>

                      {containers.length === 0 ? (
                        <div className="p-6 rounded-2xl bg-slate-50 text-center text-xs text-slate-400">
                          {lang === 'ar' ? 'لا توجد حاويات مسجلة في هذه العملية' : 'No containers recorded in this operation'}
                        </div>
                      ) : (
                        <div className="overflow-x-auto rounded-2xl border border-slate-200/90 shadow-2xs">
                          <table className="w-full text-xs text-start border-collapse">
                            <thead>
                              <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold text-[11px]">
                                <th className="py-2.5 px-3 text-start">#</th>
                                <th className="py-2.5 px-3 text-start">{lang === 'ar' ? 'رقم الحاوية والنوع' : 'Container & Type'}</th>
                                <th className="py-2.5 px-3 text-start">{lang === 'ar' ? 'مكان التحميل / التعتيق' : 'Destination'}</th>
                                <th className="py-2.5 px-3 text-start">{lang === 'ar' ? 'مقاول النقل' : 'Transporter'}</th>
                                <th className="py-2.5 px-3 text-start">{lang === 'ar' ? 'السيارة والسائق' : 'Car & Driver'}</th>
                                <th className="py-2.5 px-3 text-start">{lang === 'ar' ? 'تاريخ الوصول' : 'Actual Arrival'}</th>
                                <th className="py-2.5 px-3 text-start">{lang === 'ar' ? 'الخروج من بوابة العميل' : 'Gate Out'}</th>
                                <th className="py-2.5 px-3 text-start">{lang === 'ar' ? 'المستندات الناقصة' : 'Missing Docs'}</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {containers.map((c, cIdx) => (
                                <tr key={c.id || cIdx} className="hover:bg-slate-50/60 transition-colors">
                                  <td className="py-2.5 px-3 font-semibold text-slate-500">
                                    {c.ordinal || cIdx + 1}
                                  </td>
                                  <td className="py-2.5 px-3">
                                    <div className="font-bold text-slate-900 font-mono">
                                      {c.containerNumber || '—'}
                                    </div>
                                    <div className="text-[10px] text-slate-500">
                                      {c.containerType || '—'}
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-3 font-medium text-slate-700">
                                    {c.destination || '—'}
                                  </td>
                                  <td className="py-2.5 px-3 font-medium text-slate-700">
                                    {c.transporterName || '—'}
                                  </td>
                                  <td className="py-2.5 px-3">
                                    <div className="font-semibold text-slate-800">
                                      {c.carNumber || '—'}
                                    </div>
                                    <div className="text-[10.5px] text-slate-500">
                                      {c.driverName || '—'} {c.driverMobileNumber ? `(${c.driverMobileNumber})` : ''}
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-3 text-slate-600 text-[11px]">
                                    {c.actualArrivalDate ? `${String(c.actualArrivalDate).slice(0, 10)} ${c.actualArrivalTime || ''}` : '—'}
                                  </td>
                                  <td className="py-2.5 px-3 text-slate-600 text-[11px]">
                                    {c.gateOutDate ? `${String(c.gateOutDate).slice(0, 10)} ${c.gateOutTime || ''}` : '—'}
                                  </td>
                                  <td className="py-2.5 px-3 text-slate-600 text-[11px]">
                                    {c.missingDocs ? (
                                      <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 font-semibold text-[10.5px]">
                                        {c.missingDocs}
                                      </span>
                                    ) : '—'}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>

                    {/* 3. Container Updates Section if any container has updates */}
                    {containers.some((c) => c.updates && c.updates.length > 0) && (
                      <div>
                        <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
                          <span className="w-1.5 h-3.5 bg-emerald-600 rounded-full"></span>
                          <span>{lang === 'ar' ? 'سجل تحديثات الحاويات (Container Updates)' : 'Container Updates Log'}</span>
                        </h4>
                        <div className="space-y-2">
                          {containers.flatMap((c) =>
                            (c.updates || []).map((u, uIdx) => (
                              <div key={u.id || `${c.id}_${uIdx}`} className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-xs flex items-start justify-between gap-3">
                                <div>
                                  <div className="flex items-center gap-2 mb-1">
                                    <span className="font-mono font-bold text-slate-800">{c.containerNumber}</span>
                                    <span className="text-[10.5px] text-slate-400">· {fmtUpdateDateTime(u.createdAtUtc)}</span>
                                  </div>
                                  <p className="text-slate-700 leading-relaxed">{u.details}</p>
                                </div>
                                <span className="text-[10.5px] font-semibold text-slate-500 bg-white px-2 py-0.5 rounded border border-slate-200 shrink-0">
                                  {u.createdByName || 'User'}
                                </span>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Footer */}
              <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
                <span className="text-[11px] text-slate-400 flex items-center gap-1">
                  <Lock size={12} className="text-slate-400" />
                  {lang === 'ar' ? 'أرشيف العمليات المسلّمة (Delivered Archive)' : 'Delivered Archive'}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openStatusHistoryForOp(op)}
                    className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-sky-50 hover:bg-sky-100 text-sky-900 border border-sky-200 shadow-2xs transition cursor-pointer flex items-center gap-1.5"
                  >
                    <History size={12} className="text-sky-700" />
                    <span>{lang === 'ar' ? 'سجل وتاريخ الحالات' : 'Status History'}</span>
                  </button>
                  {canTakeOver && (
                    <button
                      type="button"
                      onClick={() => {
                        const targetOp = op;
                        setViewDeliveredDetailOp(null);
                        openReopenModalForOp(targetOp);
                      }}
                      className="px-4 py-2 rounded-xl text-xs font-semibold bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 shadow-2xs transition cursor-pointer flex items-center gap-1.5"
                    >
                      <RotateCcw size={12} className="text-amber-700" />
                      <span>{lang === 'ar' ? 'إعادة فتح الشحنة' : 'Reopen Operation'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setViewDeliveredDetailOp(null)}
                    className="px-5 py-2 rounded-xl text-xs font-semibold bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 shadow-2xs transition cursor-pointer"
                  >
                    {lang === 'ar' ? 'إغلاق' : 'Close'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* 10. Active Operation Full Details Slide-over Drawer (Read-Only Master/Containers + Editable Latest Update) */}
      {activeDetailDrawer && !isDeliveredTab && currentDir !== 'Deleted' && (() => {
        const drawerDir = activeDetailDrawer.dir || currentDir;
        const sourceList = isServerSide
          ? serverPageRows
          : drawerDir === 'Export'
            ? activeExportRows
            : activeImportRows;
        const liveShipRows = sourceList.filter((r) => r._ref === activeDetailDrawer.shipRef);
        const shipRows = liveShipRows.length > 0 ? liveShipRows : activeDetailDrawer.rowsSnapshot || [];
        if (shipRows.length === 0) return null;

        const firstRow = shipRows[0];
        const isImport = drawerDir === 'Import' || firstRow.operationType === 'Import';
        const refNum = isImport ? firstRow.bl : (firstRow.booking || firstRow.bl);
        const portName = isImport ? (firstRow.pod || '—') : (firstRow.pol || '—');
        const terminalName = firstRow.terminal ? (firstRow.terminalCode ? `${firstRow.terminal} (${firstRow.terminalCode})` : firstRow.terminal) : '—';
        const podExportName = !isImport ? (firstRow.pod || '—') : null;
        const powName = !isImport ? (firstRow.pow || '—') : null;
        const clearanceType = !isImport ? (firstRow.clrType || '—') : null;
        const customs = !isImport ? (firstRow.customs || '—') : null;

        const selectedRow = activeDetailDrawer.selectedRowId
          ? shipRows.find((r) => r._rowId === activeDetailDrawer.selectedRowId) || null
          : null;
        const pairedPartner = selectedRow?._pairId
          ? shipRows.find(
              (r) =>
                r._pairId === selectedRow._pairId &&
                r._rowId !== selectedRow._rowId &&
                r._containerId !== selectedRow._containerId
            )
          : null;

        const isManualUpdate = (up) =>
          !up?.details ||
          (!up.details.startsWith('Export container updated') &&
            !up.details.startsWith('Import container updated'));

        // Show manual updates for the selected container (or all containers in this shipment if none selected yet)
        const visibleUpdates = selectedRow
          ? (selectedRow.updates || [])
              .filter(isManualUpdate)
              .map((u) => ({
                ...u,
                _cntrLabel: selectedRow.cntr || `#${selectedRow._ordinal || 1}`,
              }))
          : shipRows
              .flatMap((rowItem, idx) =>
                (rowItem.updates || [])
                  .filter(isManualUpdate)
                  .map((u) => ({
                    ...u,
                    _cntrLabel: rowItem.cntr || `#${rowItem._ordinal || idx + 1}`,
                  }))
              )
              .sort((a, b) => new Date(b.createdAtUtc || 0) - new Date(a.createdAtUtc || 0));

        const selectDrawerContainer = (rowId) => {
          setActiveDetailDrawer((prev) => (prev ? { ...prev, selectedRowId: rowId } : prev));
        };

        return (
          <div
            className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-200"
            onClick={closeActiveDetailDrawer}
          >
            <div
              className="w-full max-w-3xl h-full bg-white shadow-2xl flex flex-col border-s border-slate-200 animate-in slide-in-from-right duration-250 overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-gradient-to-r from-sky-50/70 via-white to-slate-50">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-sky-100 text-sky-700 flex items-center justify-center shrink-0 shadow-2xs">
                    <Eye size={20} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm font-bold text-slate-800">
                        {lang === 'ar' ? 'تفاصيل العملية الكاملة' : 'Operation Full Details'}
                      </h3>
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          isImport
                            ? 'bg-sky-50 text-sky-700 border border-sky-200'
                            : 'bg-purple-50 text-purple-700 border border-purple-200'
                        }`}
                      >
                        {isImport ? 'Import' : 'Export'}
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                        <Lock size={10} />
                        {lang === 'ar' ? 'البيانات للقراءة فقط' : 'Read-Only Info'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 font-medium mt-0.5">
                      {firstRow.shipNo || refNum || firstRow._ref} · {firstRow._ref}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={closeActiveDetailDrawer}
                  className="w-8 h-8 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center transition cursor-pointer"
                  title={lang === 'ar' ? 'إغلاق' : 'Close'}
                >
                  <X size={16} />
                </button>
              </div>

              {/* Operation Summary Banner */}
              <div className="px-6 py-3 bg-sky-50/70 border-b border-sky-100 flex items-center justify-between gap-3 text-xs flex-wrap">
                <div className="flex items-center gap-3 flex-wrap">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-sky-500 animate-pulse"></span>
                    <span className="text-slate-600">
                      {lang === 'ar' ? 'أنشئت بواسطة:' : 'Created By:'}{' '}
                      <strong className="text-sky-950">{firstRow.oper || firstRow._createdByName || '—'}</strong>
                    </span>
                  </div>
                  <div className="text-slate-500 text-[11px]">
                    <span>{lang === 'ar' ? 'تاريخ الإنشاء:' : 'Created At:'} </span>
                    <strong className="text-slate-700">{fmtEnteredDate(firstRow._createdAtUtc) || '—'}</strong>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await copyShipmentRowsToClipboard(shipRows, activeDetailDrawer.shipRef, drawerDir);
                      if (ok) {
                        setDrawerCopied(true);
                        if (drawerCopyTimerRef.current) clearTimeout(drawerCopyTimerRef.current);
                        drawerCopyTimerRef.current = setTimeout(() => setDrawerCopied(false), 2200);
                      }
                    }}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-xs font-semibold shadow-2xs transition cursor-pointer active:scale-95 ${
                      drawerCopied
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                        : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                    title={lang === 'ar' ? 'نسخ بيانات العملية بالهيدرز (جاهزة لـ Excel / Outlook)' : 'Copy operation rows with headers'}
                  >
                    {drawerCopied ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} className="text-slate-500" />}
                    <span>{drawerCopied ? (lang === 'ar' ? 'تم النسخ' : 'Copied') : (lang === 'ar' ? 'نسخ' : 'Copy')}</span>
                  </button>
                  {onEmailIt && (
                    <button
                      type="button"
                      onClick={() => onEmailIt([activeDetailDrawer.shipRef], shipRows)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white hover:bg-sky-50 text-sky-700 border border-sky-200 text-xs font-semibold shadow-2xs transition cursor-pointer active:scale-95"
                      title={lang === 'ar' ? 'إرسال العملية بالإيميل' : 'Email this operation'}
                    >
                      <Mail size={12} className="text-sky-600" />
                      <span>{lang === 'ar' ? 'إيميل' : 'Email it'}</span>
                    </button>
                  )}
                  {canExportExcel && onExportExcel && (
                    <button
                      type="button"
                      onClick={() => onExportExcel([activeDetailDrawer.shipRef], shipRows)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white hover:bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold shadow-2xs transition cursor-pointer active:scale-95"
                      title={lang === 'ar' ? 'حفظ العملية كملف Excel' : 'Save this operation as Excel'}
                    >
                      <FileSpreadsheet size={12} className="text-emerald-600" />
                      <span>{lang === 'ar' ? 'إكسيل' : 'Save as Excel'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openStatusHistoryModal(activeDetailDrawer.shipRef, shipRows)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white hover:bg-sky-50 text-sky-700 border border-sky-200 text-xs font-semibold shadow-2xs transition cursor-pointer active:scale-95"
                    title={lang === 'ar' ? 'عرض سجل وتاريخ الحالات الزمني' : 'View Status History'}
                  >
                    <History size={12} className="text-sky-600" />
                    <span>{lang === 'ar' ? 'سجل الحالات' : 'Status History'}</span>
                  </button>
                </div>
              </div>

              {/* Body */}
              <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
                {/* 1. Shipment & Master Info (Read-Only) */}
                <div>
                  <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
                    <span className="w-1.5 h-3.5 bg-sky-600 rounded-full"></span>
                    <span>{lang === 'ar' ? 'بيانات الشحنة والعملية الأساسية' : 'Shipment & Master Info'}</span>
                  </h4>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                      <span className="text-[10px] text-slate-400 block font-medium">
                        {lang === 'ar' ? 'العميل' : 'Client'}
                      </span>
                      <span className="text-xs font-bold text-slate-800 truncate block" title={firstRow.client}>
                        {firstRow.client || '—'}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                      <span className="text-[10px] text-slate-400 block font-medium">
                        {lang === 'ar' ? 'الخط الملاحي' : 'Shipping Line'}
                      </span>
                      <span className="text-xs font-bold text-slate-800 truncate block" title={firstRow.line}>
                        {firstRow.line || '—'}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                      <span className="text-[10px] text-slate-400 block font-medium">
                        {lang === 'ar' ? 'البوليصة / البوكينج' : 'BL / Booking'}
                      </span>
                      <span className="text-xs font-bold text-slate-800 truncate block" title={refNum}>
                        {refNum || '—'}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                      <span className="text-[10px] text-slate-400 block font-medium">
                        {lang === 'ar' ? 'رقم الشهادة' : 'Certificate No.'}
                      </span>
                      <span className="text-xs font-bold text-slate-800 truncate block">
                        {firstRow.cert || '—'}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                      <span className="text-[10px] text-slate-400 block font-medium">
                        {lang === 'ar' ? (isImport ? 'ميناء الوصول (POD)' : 'ميناء الشحن (POL)') : (isImport ? 'POD' : 'POL')}
                      </span>
                      <span className="text-xs font-bold text-slate-800 truncate block">
                        {portName}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                      <span className="text-[10px] text-slate-400 block font-medium">
                        {lang === 'ar' ? 'المحطة (Terminal)' : 'Terminal'}
                      </span>
                      <span className="text-xs font-bold text-slate-800 truncate block" title={terminalName}>
                        {terminalName}
                      </span>
                    </div>

                    {!isImport && (
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                        <span className="text-[10px] text-slate-400 block font-medium">
                          {lang === 'ar' ? 'ميناء الوصول (POD)' : 'POD'}
                        </span>
                        <span className="text-xs font-bold text-slate-800 truncate block">
                          {podExportName}
                        </span>
                      </div>
                    )}

                    {!isImport && (
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                        <span className="text-[10px] text-slate-400 block font-medium">
                          {lang === 'ar' ? 'ميناء العبور (POW)' : 'POW'}
                        </span>
                        <span className="text-xs font-bold text-slate-800 truncate block">
                          {powName}
                        </span>
                      </div>
                    )}

                    {!isImport && (
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                        <span className="text-[10px] text-slate-400 block font-medium">
                          {lang === 'ar' ? 'نوع التخليص' : 'Clearance Type'}
                        </span>
                        <span className="text-xs font-bold text-slate-800 truncate block">
                          {clearanceType}
                        </span>
                      </div>
                    )}

                    {!isImport && customs && customs !== '—' && (
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                        <span className="text-[10px] text-slate-400 block font-medium">
                          {lang === 'ar' ? 'الجمارك' : 'Customs'}
                        </span>
                        <span className="text-xs font-bold text-slate-800 truncate block">
                          {customs}
                        </span>
                      </div>
                    )}

                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                      <span className="text-[10px] text-slate-400 block font-medium">
                        {lang === 'ar' ? 'تاريخ استلام الفواتير' : 'Invoices Rcv'}
                      </span>
                      <span className="text-xs font-semibold text-slate-700 block">
                        {firstRow.invRcv ? fmtDay(firstRow.invRcv) : '—'}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                      <span className="text-[10px] text-slate-400 block font-medium">
                        {lang === 'ar' ? 'عدد الحاويات' : 'CNTR Volume'}
                      </span>
                      <span className="text-xs font-bold text-slate-800 block">
                        {firstRow.vol || shipRows.length}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                      <span className="text-[10px] text-slate-400 block font-medium">
                        {lang === 'ar' ? 'الحالة' : 'Status'}
                      </span>
                      <span className="text-xs font-bold text-sky-700 block">
                        {firstRow.status || 'Open'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 2. Containers & Trips Table (Read-Only, click row to select container for update) */}
                <div>
                  <div className="flex items-center justify-between mb-2.5">
                    <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                      <span className="w-1.5 h-3.5 bg-sky-600 rounded-full"></span>
                      <span>
                        {lang === 'ar'
                          ? `تفاصيل الحاويات ورحلات النقل (${shipRows.length})`
                          : `Containers & Trips (${shipRows.length})`}
                      </span>
                    </h4>
                    {shipRows.length > 1 && (
                      <span className="text-[11px] text-slate-500 font-medium">
                        {lang === 'ar' ? 'اضغط على أي حاوية لتحديدها لإضافة تحديث' : 'Click any container row to select it for update'}
                      </span>
                    )}
                  </div>

                  <div className="overflow-x-auto rounded-2xl border border-slate-200/90 shadow-2xs">
                    <table className="w-full text-xs text-start border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold text-[11px]">
                          <th className="py-2.5 px-3 text-start">#</th>
                          <th className="py-2.5 px-3 text-start">{lang === 'ar' ? 'رقم الحاوية والنوع' : 'Container & Type'}</th>
                          <th className="py-2.5 px-3 text-start">{lang === 'ar' ? 'مكان التحميل / التعتيق' : 'Destination'}</th>
                          <th className="py-2.5 px-3 text-start">{lang === 'ar' ? 'مقاول النقل' : 'Transporter'}</th>
                          <th className="py-2.5 px-3 text-start">{lang === 'ar' ? 'السيارة والسائق' : 'Car & Driver'}</th>
                          <th className="py-2.5 px-3 text-start">{lang === 'ar' ? 'تاريخ الوصول' : 'Actual Arrival'}</th>
                          <th className="py-2.5 px-3 text-start">{lang === 'ar' ? 'الخروج من بوابة العميل' : 'Gate Out'}</th>
                          <th className="py-2.5 px-3 text-start">{lang === 'ar' ? 'المستندات الناقصة' : 'Missing Docs'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {shipRows.map((cRow, cIdx) => {
                          const isSelectedCntr = selectedRow?._rowId === cRow._rowId;
                          return (
                            <tr
                              key={cRow._rowId || cIdx}
                              onClick={() => selectDrawerContainer(cRow._rowId)}
                              className={`cursor-pointer transition-colors ${
                                isSelectedCntr
                                  ? 'bg-sky-50/90 ring-1 ring-inset ring-sky-300'
                                  : 'hover:bg-slate-50/80'
                              }`}
                            >
                              <td className="py-2.5 px-3 font-semibold text-slate-500">
                                <div className="flex items-center gap-1.5">
                                  {isSelectedCntr && <span className="w-2 h-2 rounded-full bg-sky-600 shrink-0" />}
                                  <span>{cRow._ordinal || cIdx + 1}</span>
                                </div>
                              </td>
                              <td className="py-2.5 px-3">
                                <div className="font-bold text-slate-900 font-mono">
                                  {cRow.cntr || '—'}
                                </div>
                                <div className="text-[10px] text-slate-500">
                                  {cRow.size || '—'}
                                </div>
                              </td>
                              <td className="py-2.5 px-3 font-medium text-slate-700">
                                {cRow.dest || '—'}
                              </td>
                              <td className="py-2.5 px-3 font-medium text-slate-700">
                                {cRow.trucker || '—'}
                              </td>
                              <td className="py-2.5 px-3">
                                <div className="font-semibold text-slate-800">
                                  {cRow.car || '—'}
                                </div>
                                <div className="text-[10.5px] text-slate-500">
                                  {cRow.driver || '—'} {cRow.mob ? `(${cRow.mob})` : ''}
                                </div>
                              </td>
                              <td className="py-2.5 px-3 text-slate-600 text-[11px]">
                                {cRow.arrDate ? `${fmtDay(cRow.arrDate)} ${cRow.arrTime ? fmtTime12(cRow.arrTime) : ''}` : '—'}
                              </td>
                              <td className="py-2.5 px-3 text-slate-600 text-[11px]">
                                {cRow.gateOut ? `${fmtDay(cRow.gateOut)} ${cRow.gateOutT ? fmtTime12(cRow.gateOutT) : ''}` : '—'}
                              </td>
                              <td className="py-2.5 px-3 text-slate-600 text-[11px]">
                                {cRow.missDoc ? (
                                  <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 font-semibold text-[10.5px]">
                                    {cRow.missDoc}
                                  </span>
                                ) : '—'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* 3. Editable Latest Update + Container Updates Log */}
                <div
                  ref={drawerUpdatesSectionRef}
                  className={`rounded-2xl border bg-gradient-to-b from-sky-50/50 to-white p-4 space-y-3.5 transition-all duration-300 ${
                    drawerFocusTarget === 'input'
                      ? 'border-sky-400 ring-4 ring-sky-200/80 shadow-md'
                      : drawerFocusTarget === 'selector'
                        ? 'border-amber-400 ring-4 ring-amber-200/80 shadow-md'
                        : 'border-sky-200 shadow-xs'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                      <span className="w-1.5 h-3.5 bg-cyan-600 rounded-full"></span>
                      <span>{lang === 'ar' ? 'أحدث التحديثات (Latest Update - قابل للتعديل)' : 'Latest Update (Editable)'}</span>
                    </h4>
                    {selectedRow && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-sky-100 text-sky-900 border border-sky-200 text-[11px] font-bold font-mono">
                        <span>{selectedRow.cntr || `#${selectedRow._ordinal || 1}`}</span>
                        {pairedPartner && (
                          <span className="text-sky-700 font-sans font-semibold">
                            + {pairedPartner.cntr || `#${pairedPartner._ordinal || ''}`} (Paired)
                          </span>
                        )}
                      </span>
                    )}
                  </div>

                  {/* Container Selector Pills when shipment has multiple containers (Method B: require explicit single-container choice) */}
                  {shipRows.length > 1 && (
                    <div
                      className={`space-y-2 rounded-xl transition-all duration-300 ${
                        !selectedRow
                          ? `p-3 border ${
                              drawerFocusTarget === 'selector'
                                ? 'bg-amber-50/90 border-amber-400 ring-2 ring-amber-300'
                                : 'bg-amber-50/50 border-amber-200'
                            }`
                          : ''
                      }`}
                    >
                      <div className="text-[11px] font-bold text-slate-700">
                        {selectedRow
                          ? (lang === 'ar' ? 'الحاوية المحددة للتحديث:' : 'Selected container for update:')
                          : (lang === 'ar' ? 'اختر حاوية واحدة أولاً لكتابة التحديث:' : 'Select one container first to write an update:')}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {shipRows.map((cRow, idx) => {
                          const isSelectedCntr = selectedRow?._rowId === cRow._rowId;
                          const label = cRow.cntr || `${lang === 'ar' ? 'حاوية' : 'Container'} #${cRow._ordinal || idx + 1}`;
                          return (
                            <button
                              key={cRow._rowId || idx}
                              ref={(el) => {
                                drawerCntrBtnRefs.current[idx] = el;
                              }}
                              type="button"
                              onClick={() => selectDrawerContainer(cRow._rowId)}
                              onKeyDown={(e) => {
                                const isRtl = lang === 'ar';
                                if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                                  e.preventDefault();
                                  const step = (e.key === 'ArrowRight') ? (isRtl ? -1 : 1) : (isRtl ? 1 : -1);
                                  const nextIdx = (idx + step + shipRows.length) % shipRows.length;
                                  drawerCntrBtnRefs.current[nextIdx]?.focus();
                                }
                              }}
                              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer flex items-center gap-1.5 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:ring-offset-1 ${
                                isSelectedCntr
                                  ? 'bg-[#0f4c81] text-white border-[#0f4c81] shadow-xs'
                                  : 'bg-white text-slate-700 border-slate-300 hover:border-sky-400 hover:bg-sky-50'
                              }`}
                            >
                              <span className="font-mono">{label}</span>
                              {cRow.size && (
                                <span className={`text-[10px] font-medium ${isSelectedCntr ? 'text-sky-100' : 'text-slate-400'}`}>
                                  ({cRow.size})
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Warning prompt if multi-container shipment opened from shipment-level cell */}
                  {!selectedRow && shipRows.length > 1 && (
                    <div className="px-3.5 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold flex items-center gap-2">
                      <AlertTriangle size={15} className="text-amber-600 shrink-0" />
                      <span>
                        {lang === 'ar'
                          ? 'هذه الشحنة تحتوي على أكثر من حاوية — اختر رقم الحاوية المطلوبة أعلاه لتفعيل خانة كتابة التحديث.'
                          : 'This shipment has multiple containers — please select the target container above to enable the update input.'}
                      </span>
                    </div>
                  )}

                  {/* Add Update Input Form */}
                  <div>
                    <div className="flex items-center gap-2">
                      <input
                        ref={drawerUpdateInputRef}
                        type="text"
                        disabled={!selectedRow || isSubmittingDrawerUpdate}
                        placeholder={
                          !selectedRow
                            ? (lang === 'ar' ? 'اختر الحاوية أولاً لإضافة التحديث...' : 'Select a container first...')
                            : (lang === 'ar' ? 'اكتب التحديث واضغط Enter...' : 'Type the update and press Enter...')
                        }
                        value={drawerUpdateText}
                        onChange={(e) => setDrawerUpdateText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleDrawerAddUpdate();
                          }
                        }}
                        className={`flex-1 rounded-xl border bg-white px-4 py-2.5 text-sm text-slate-800 outline-none focus:border-sky-500 focus:ring-4 focus:ring-sky-200/80 placeholder:text-slate-400 disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed transition-all ${
                          drawerFocusTarget === 'input' ? 'border-sky-500 ring-4 ring-sky-200/80' : 'border-slate-300'
                        }`}
                      />
                      <button
                        type="button"
                        disabled={!selectedRow || isSubmittingDrawerUpdate || !drawerUpdateText.trim()}
                        onClick={handleDrawerAddUpdate}
                        className="px-5 py-2.5 rounded-xl bg-[#0f4c81] hover:bg-[#0c3c66] text-white text-sm font-semibold transition disabled:opacity-40 disabled:cursor-not-allowed shrink-0 flex items-center gap-1 shadow-sm cursor-pointer"
                      >
                        {isSubmittingDrawerUpdate ? (
                          <RefreshCw size={14} className="animate-spin" />
                        ) : (
                          '+ Add update'
                        )}
                      </button>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1.5 font-medium">
                      {lang === 'ar' ? 'سيتم التسجيل باسم ' : 'Will be recorded as '}
                      <span className="font-semibold text-slate-600">{currentUserName}</span>
                    </p>
                  </div>

                  {/* Container Updates Log (Latest First) */}
                  <div className="pt-1">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                        {lang === 'ar' ? 'سجل تحديثات الحاويات (Container Updates Log)' : 'Container Updates Log'}
                      </span>
                      <span className="text-[11px] font-semibold text-slate-400">
                        {visibleUpdates.length}
                      </span>
                    </div>

                    {visibleUpdates.length === 0 ? (
                      <div className="py-6 rounded-xl bg-slate-50 border border-slate-100 text-center text-xs text-slate-400 italic font-medium">
                        {lang === 'ar' ? 'لا توجد تحديثات يدوية حتى الآن' : 'No manual updates yet'}
                      </div>
                    ) : (
                      <div className="space-y-2 max-h-72 overflow-y-auto pr-0.5">
                        {visibleUpdates.map((u, uIdx) => {
                          const itemNumber = visibleUpdates.length - uIdx;
                          const isLatest = uIdx === 0;
                          return (
                            <div
                              key={u.id || `${u._cntrLabel}_${uIdx}`}
                              className="flex items-start justify-between gap-3 p-3 rounded-xl border border-slate-200/90 bg-white hover:border-slate-300 transition shadow-2xs"
                            >
                              <div className="flex items-start gap-2.5 min-w-0">
                                <div className="w-6 h-6 rounded-full bg-[#0f4c81] text-white font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                                  {itemNumber}
                                </div>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2 flex-wrap mb-0.5">
                                    <span className="font-mono font-bold text-xs text-slate-800">{u._cntrLabel}</span>
                                    <span className="text-[10.5px] text-slate-400">· {fmtUpdateDateTime(u.createdAtUtc)}</span>
                                    <span className="text-[10.5px] font-semibold text-slate-600">
                                      · {u.createdByName || currentUserName}
                                    </span>
                                  </div>
                                  <p className="text-xs font-semibold text-slate-800 leading-relaxed break-words">
                                    {u.details}
                                  </p>
                                </div>
                              </div>

                              {isLatest && (
                                <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 text-[10.5px] font-semibold border border-emerald-200/70 shrink-0">
                                  latest
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
                <span className="text-[11px] text-slate-400 flex items-center gap-1">
                  <Lock size={12} className="text-slate-400" />
                  {lang === 'ar' ? 'عرض تفاصيل الشحنة (التحديثات فقط متاحة)' : 'Operation Details (Updates Only Editable)'}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openStatusHistoryModal(activeDetailDrawer.shipRef, shipRows)}
                    className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-sky-50 hover:bg-sky-100 text-sky-900 border border-sky-200 shadow-2xs transition cursor-pointer flex items-center gap-1.5"
                  >
                    <History size={12} className="text-sky-700" />
                    <span>{lang === 'ar' ? 'سجل وتاريخ الحالات' : 'Status History'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={closeActiveDetailDrawer}
                    className="px-5 py-2 rounded-xl text-xs font-semibold bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 shadow-2xs transition cursor-pointer"
                  >
                    {lang === 'ar' ? 'إغلاق' : 'Close'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Datalists for Vehicles and Drivers lookups */}
      <datalist id="vehicles-lookup-datalist">
        {Array.from(
          new Set(
            (lookups.vehicles || [])
              .map((v) => (v.carNumber || '').trim())
              .filter((cn) => {
                if (!cn || cn.length < 2) return false;
                // Exclude junk like single repeated letters: eeee, rrrrrrr, فففف, ههه
                if (cn.split('').every((c) => c === cn[0])) return false;
                const low = cn.toLowerCase();
                if (['test', 'تجربة', 'تجربه', 'null', 'undefined', 'asd', 'asdf'].includes(low)) return false;
                return true;
              })
          )
        )
          .sort((a, b) => a.localeCompare(b, 'ar', { numeric: true }))
          .map((carNum) => (
            <option key={carNum} value={carNum}>
              {carNum}
            </option>
          ))}
      </datalist>

      <datalist id="drivers-lookup-datalist">
        {Array.from(
          new Map(
            (lookups.drivers || [])
              .filter((d) => {
                const name = (d.name || '').trim();
                if (!name || name.length < 2) return false;
                if (name.split('').every((c) => c === name[0])) return false;
                const low = name.toLowerCase();
                if (['test', 'تجربة', 'تجربه', 'null', 'undefined', 'asd', 'asdf'].includes(low)) return false;
                return true;
              })
              .map((d) => [d.name.trim(), d])
          ).values()
        )
          .sort((a, b) => (a.name || '').localeCompare(b.name || '', 'ar'))
          .map((d) => (
            <option key={d.id || d.name} value={d.name.trim()}>
              {d.name.trim()} {d.mobileNumber ? `(${d.mobileNumber.trim()})` : ''}
            </option>
          ))}
      </datalist>

      {/* Internal Toast Fallback */}
      {internalToast && (
        <div
          onMouseEnter={() => {
            if (internalToastTimeoutRef.current) clearTimeout(internalToastTimeoutRef.current);
          }}
          onMouseLeave={() => {
            if (internalToastTimeoutRef.current) clearTimeout(internalToastTimeoutRef.current);
            internalToastTimeoutRef.current = setTimeout(() => setInternalToast(null), 4000);
          }}
          className={`fixed bottom-6 right-6 z-50 flex items-start gap-3.5 p-4 rounded-2xl shadow-2xl border backdrop-blur-xl transition-all animate-in fade-in slide-in-from-bottom-5 duration-300 max-w-lg ${internalToast.type === 'error'
            ? 'bg-rose-950/95 text-rose-100 border-rose-600/70 shadow-rose-950/50 ring-1 ring-rose-500/30'
            : internalToast.type === 'warning'
              ? 'bg-amber-950/95 text-amber-100 border-amber-500/70 shadow-amber-950/50 ring-1 ring-amber-500/30'
              : internalToast.type === 'success'
                ? 'bg-emerald-950/95 text-emerald-100 border-emerald-500/70 shadow-emerald-950/50 ring-1 ring-emerald-500/30'
                : 'bg-slate-900/95 text-slate-100 border-slate-700/80 shadow-slate-950/50 ring-1 ring-slate-600/30'
            }`}
          dir={lang === 'ar' ? 'rtl' : 'ltr'}
        >
          {/* Status Icon */}
          <div className="shrink-0 mt-0.5">
            {internalToast.type === 'error' && (
              <div className="p-2 rounded-xl bg-rose-500/20 text-rose-300">
                <AlertCircle size={20} />
              </div>
            )}
            {internalToast.type === 'warning' && (
              <div className="p-2 rounded-xl bg-amber-500/20 text-amber-300">
                <AlertTriangle size={20} />
              </div>
            )}
            {internalToast.type === 'success' && (
              <div className="p-2 rounded-xl bg-emerald-500/20 text-emerald-300">
                <CheckCircle size={20} />
              </div>
            )}
            {internalToast.type === 'info' && (
              <div className="p-2 rounded-xl bg-sky-500/20 text-sky-300">
                <Info size={20} />
              </div>
            )}
          </div>

          {/* Content Body */}
          <div className="flex-1 min-w-0 pr-1">
            {internalToast.title && (
              <div className="text-xs font-bold uppercase tracking-wider mb-1 opacity-90 flex items-center gap-1.5">
                <span>{internalToast.title}</span>
              </div>
            )}
            <div className="text-xs sm:text-sm font-medium leading-relaxed select-text">
              {internalToast.message}
            </div>
          </div>

          {/* Dismiss Button */}
          <button
            type="button"
            onClick={() => setInternalToast(null)}
            className="shrink-0 text-slate-400 hover:text-white p-1 rounded-lg hover:bg-white/10 transition cursor-pointer"
            title={lang === 'ar' ? 'إغلاق' : 'Close'}
          >
            <X size={16} />
          </button>
        </div>
      )}
    </div>
  );
}
