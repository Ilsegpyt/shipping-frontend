import { useState, useEffect, useRef, useCallback } from 'react';
import { mapBackendOperationsToFrontend } from '../../../operationsAdapter';
import { getPagedOperations } from '../../../../../../../services/operationsService';
import { ARCHIVE_ONLY_FILTERS } from '../../../fclRules';

export default function useServerPaging({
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
}) {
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
    [pageSize, inactivePageSize, serializeFilters, setIsPageLoading, setServerPageOperations, setServerPageRows, setServerTotalContainers, setServerTotalCount, setServerTotalPages]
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
  }, [isServerSide, page, debouncedSearchTerm, filters, currentDir, fetchServerPage, serializeFilters, setIsPageLoading, setServerPageOperations, setServerPageRows, setServerTotalContainers, setServerTotalCount, setServerTotalPages]);

  // Pre-warm Export and Delivered page 1 in background on initial load so switching is instant 0ms
  const hasPrewarmedRef = useRef(false);
  useEffect(() => {
    if (currentDir === 'Import' && serverPageRows.length > 0 && !hasPrewarmedRef.current) {
      hasPrewarmedRef.current = true;
      fetchServerPage(1, '', {}, 'Export', true);
      fetchServerPage(1, '', {}, 'Delivered', true);
    }
  }, [currentDir, serverPageRows.length, fetchServerPage]);

  return {
    clearTabPagesCache,
    debouncedSearchTerm,
    fetchServerPage,
    serializeFilters,
    tabPagesCacheRef,
  };
}
