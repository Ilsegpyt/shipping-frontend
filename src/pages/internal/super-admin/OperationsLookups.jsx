import ApiFieldError from "../../../components/common/ApiFieldError";
import { DashboardStatusBadge, DashboardPage, DashboardPageHeader, DashboardButton, DashboardTableSurface, DashboardActionMenu, DashboardActionItem, DashboardSearchField, DashboardToolbar } from "../../../components/dashboard/DashboardUI";
import "../../../components/dashboard/management-operations-lookups.css";
import { useEffect, useState } from 'react';
import {
  Anchor,
  MapPin,
  User,
  Ship,
  Truck,
  Car,
  Plus,
  Search,
  RefreshCw,
  CheckCircle2,
  XCircle,
  X,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Building2,
  Ellipsis
} from 'lucide-react';
import * as opsService from '../../../services/operationsService';
import { useAuth } from '../../../auth/AuthContext';
import { extractApiErrorMessage, extractApiFieldErrors } from '../../../utils/errorUtils';

const TABS = [
  { key: 'lines', label: 'Shipping Lines', icon: Ship, hasSubtype: false, description: 'Common shipping lines for FCL & FTL operations.' },
  { key: 'destinations', label: 'Destinations', icon: MapPin, hasSubtype: false, description: 'Common destinations and delivery areas.' },
  { key: 'ports', label: 'Ports & Airports', icon: Anchor, hasSubtype: true, fclLabel: 'Sea Ports (FCL)', ftlLabel: 'Airports (FTL)' },
  { key: 'terminals', label: 'Terminals', icon: Building2, hasSubtype: true, fclLabel: 'Sea Port Terminals (FCL)', ftlLabel: 'Air Terminals (FTL)' },
  { key: 'drivers', label: 'Drivers', icon: User, hasSubtype: true, fclLabel: 'FCL Drivers', ftlLabel: 'FTL Drivers' },
  { key: 'transporters', label: 'Transporters', icon: Truck, hasSubtype: true, fclLabel: 'FCL Transporters', ftlLabel: 'FTL Transporters' },
  { key: 'vehicles', label: 'Vehicles', icon: Car, hasSubtype: true, fclLabel: 'FCL Vehicles', ftlLabel: 'FTL Vehicles' }
];

const FTL_TRUCK_TYPES = [
  { value: 'Dabbaba', label: 'دبابة (Dabbaba)' },
  { value: 'Jambo 4m', label: 'جامبو 4م (Jambo 4m)' },
  { value: 'Jambo 6m', label: 'جامبو 6م (Jambo 6m)' },
  { value: 'Trailer 6m', label: 'تريلا 6م (Trailer 6m)' },
  { value: 'Trailer 12m', label: 'تريلا 12م (Trailer 12m)' }
];

export default function OperationsLookups() {
  const { user } = useAuth();
  const isFullLookupsAdmin = Boolean(
    user?.isSuperAdmin ||
    user?.role === 'SuperAdmin' ||
    user?.roleName === 'Super Admin'
  );
  // Scoped access (e.g. Supervisor FTL Operation): Destinations tab only, Add + Edit, no Deactivate.
  const isDestinationsOnly =
    !isFullLookupsAdmin && Boolean(user?.permissions?.includes('operations.destinations.manage'));
  const visibleTabs = isDestinationsOnly
    ? TABS.filter((t) => t.key === 'destinations')
    : TABS;

  const [activeTab, setActiveTab] = useState(isDestinationsOnly ? 'destinations' : 'lines');
  const [subType, setSubType] = useState('fcl'); // 'fcl' | 'ftl'
  const [openActionId, setOpenActionId] = useState(null);
  const [data, setData] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [activeCount, setActiveCount] = useState(0);
  const [inactiveCount, setInactiveCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('active'); // 'active' | 'inactive' | 'all'
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [error, setError] = useState('');
  const [lookupFields, setLookupFields] = useState({});
  const [successMsg, setSuccessMsg] = useState('');

  // Lookup dependencies
  const [ftlTransportersList, setFtlTransportersList] = useState([]);
  const [fclPortsList, setFclPortsList] = useState([]);

  // Modals
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Form State
  const [formData, setFormData] = useState({
    name: '',
    code: '',
    arabicName: '',
    portId: '',
    abbreviation: '',
    driverNumber: '',
    mobileNumber: '',
    carNumber: '',
    plateNumber: '',
    truckType: 'Jambo 6m',
    ftlTransporterId: '',
    isActive: true
  });

  // Debounce search term by 300ms
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchTerm);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  // Auto-clear page error after 5 seconds so it doesn't get stuck permanently
  useEffect(() => {
    if (!error || addModalOpen || editModalOpen || deleteModalOpen) return;
    const timer = setTimeout(() => setError(''), 5000);
    return () => clearTimeout(timer);
  }, [error, addModalOpen, editModalOpen, deleteModalOpen]);

  const loadData = async (
    tab = activeTab,
    currentSubType = subType,
    targetPage = page,
    targetPageSize = pageSize,
    targetSearch = debouncedSearch,
    targetStatus = statusFilter
  ) => {
    if (isDestinationsOnly && tab !== 'destinations') return;
    try {
      setLoading(true);
      setError(''); setLookupFields({});
      const params = {
        page: targetPage,
        pageSize: targetPageSize,
        search: targetSearch.trim() || undefined,
        status: targetStatus
      };

      let result;
      if (tab === 'lines') {
        result = await opsService.getShippingLinesFull(params);
      } else if (tab === 'destinations') {
        result = await opsService.getDestinationsFull(params);
      } else if (tab === 'terminals') {
        result = currentSubType === 'ftl'
          ? await opsService.getFtlTerminalsFull(params)
          : await opsService.getPortTerminalsFull(params);
      } else if (tab === 'ports') {
        result = currentSubType === 'ftl'
          ? await opsService.getFtlAirportsFull(params)
          : await opsService.getPortsFull(params);
      } else if (tab === 'drivers') {
        result = currentSubType === 'ftl'
          ? await opsService.getFtlDriversFull(params)
          : await opsService.getDriversFull(params);
      } else if (tab === 'transporters') {
        result = currentSubType === 'ftl'
          ? await opsService.getFtlTransportersFull(params)
          : await opsService.getTransportersFull(params);
      } else if (tab === 'vehicles') {
        result = currentSubType === 'ftl'
          ? await opsService.getFtlVehiclesFull(params)
          : await opsService.getVehiclesFull(params);
      }

      if (result && Array.isArray(result.items)) {
        setData(result.items);
        setTotalCount(result.totalCount ?? 0);
        setActiveCount(result.activeCount ?? 0);
        setInactiveCount(result.inactiveCount ?? 0);
        setTotalPages(result.totalPages || 1);
      } else if (Array.isArray(result)) {
        setData(result);
        setTotalCount(result.length);
        setActiveCount(result.filter((x) => x.isActive !== false && !x.isDeleted).length);
        setInactiveCount(result.filter((x) => x.isActive === false || x.isDeleted).length);
        setTotalPages(Math.max(1, Math.ceil(result.length / targetPageSize)));
      } else {
        setData([]);
        setTotalCount(0);
        setActiveCount(0);
        setInactiveCount(0);
        setTotalPages(1);
      }
    } catch (err) {
      console.error(err);
      setError(extractApiErrorMessage(err, 'Failed to load data for ' + tab));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData(activeTab, subType, page, pageSize, debouncedSearch, statusFilter);
  }, [activeTab, subType, page, pageSize, debouncedSearch, statusFilter]);

  const handleTabChange = (newTab) => {
    if (isDestinationsOnly && newTab !== 'destinations') return;
    setActiveTab(newTab);
    setSearchTerm('');
    setDebouncedSearch('');
    setStatusFilter('active');
    setPage(1);
  };

  const handleSubTypeChange = (newSubType) => {
    setSubType(newSubType);
    setSearchTerm('');
    setDebouncedSearch('');
    setStatusFilter('active');
    setPage(1);
  };

  const handleSearchChange = (e) => {
    setSearchTerm(e.target.value);
    setPage(1);
  };

  const handleStatusFilterChange = (newStatus) => {
    setStatusFilter(newStatus);
    setPage(1);
  };

  const loadFtlTransporters = async () => {
    try {
      const res = await opsService.getFtlTransportersFull(false);
      const items = Array.isArray(res?.items) ? res.items : Array.isArray(res) ? res : [];
      setFtlTransportersList(items);
    } catch {
      setFtlTransportersList([]);
    }
  };

  const loadFclPorts = async () => {
    try {
      const res = await opsService.getPortsFull({ includeInactive: false, page: 1, pageSize: 500 });
      const items = Array.isArray(res?.items) ? res.items : Array.isArray(res) ? res : [];
      setFclPortsList(items);
    } catch {
      setFclPortsList([]);
    }
  };

  // Open Add
  const handleOpenAdd = () => {
    if (activeTab === 'vehicles' && subType === 'ftl') {
      loadFtlTransporters();
    }
    if (activeTab === 'terminals' && subType === 'fcl') {
      loadFclPorts();
    }
    setFormData({
      name: '',
      code: '',
      arabicName: '',
      portId: '',
      abbreviation: '',
      driverNumber: '',
      mobileNumber: '',
      carNumber: '',
      plateNumber: '',
      truckType: 'Jambo 6m',
      ftlTransporterId: '',
      isActive: true
    });
    setError(''); setLookupFields({});
    setAddModalOpen(true);
  };

  // Open Edit
  const handleOpenEdit = (item) => {
    if (activeTab === 'vehicles' && subType === 'ftl') {
      loadFtlTransporters();
    }
    if (activeTab === 'terminals' && subType === 'fcl') {
      loadFclPorts();
    }
    setSelectedItem(item);
    setFormData({
      name: item.name || '',
      code: item.code || '',
      arabicName: item.arabicName || '',
      portId: item.portId || '',
      abbreviation: item.abbreviation || '',
      driverNumber: item.driverNumber || '',
      mobileNumber: item.mobileNumber || '',
      carNumber: item.carNumber || '',
      plateNumber: item.plateNumber || item.carNumber || '',
      truckType: item.truckType || 'Jambo 6m',
      ftlTransporterId: item.ftlTransporterId || '',
      isActive: item.isActive !== false
    });
    setError(''); setLookupFields({});
    setEditModalOpen(true);
  };

  // Open Delete / Deactivate
  const handleOpenDelete = (item) => {
    if (isDestinationsOnly) return;
    setSelectedItem(item);
    setError(''); setLookupFields({});
    setDeleteModalOpen(true);
  };

  // Submit Add
  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      setError(''); setLookupFields({});
      if (activeTab === 'ports') {
        if (subType === 'ftl') {
          await opsService.createFtlAirport({ name: formData.name, code: formData.code || null });
        } else {
          await opsService.createPort({ name: formData.name, code: formData.code || null });
        }
      } else if (activeTab === 'destinations') {
        await opsService.createDestinationItem({ name: formData.name });
      } else if (activeTab === 'terminals') {
        if (subType === 'ftl') {
          await opsService.createFtlTerminal({ name: formData.name });
        } else {
          await opsService.createPortTerminal({
            portId: formData.portId,
            name: formData.name,
            code: formData.code || null,
            arabicName: formData.arabicName || null
          });
        }
      } else if (activeTab === 'drivers') {
        if (subType === 'ftl') {
          await opsService.createFtlDriver({
            name: formData.name,
            driverNumber: formData.driverNumber || null,
            mobileNumber: formData.mobileNumber || null
          });
        } else {
          await opsService.createDriver({
            driverNumber: formData.driverNumber,
            name: formData.name,
            mobileNumber: formData.mobileNumber || null
          });
        }
      } else if (activeTab === 'lines') {
        await opsService.createShippingLine({ name: formData.name, abbreviation: formData.abbreviation || null });
      } else if (activeTab === 'transporters') {
        if (subType === 'ftl') {
          await opsService.createFtlTransporter({ name: formData.name });
        } else {
          await opsService.createTransporter({ name: formData.name });
        }
      } else if (activeTab === 'vehicles') {
        if (subType === 'ftl') {
          await opsService.createFtlVehicle({
            plateNumber: formData.plateNumber || formData.carNumber,
            truckType: formData.truckType,
            ftlTransporterId: formData.ftlTransporterId || null
          });
        } else {
          await opsService.createVehicle({ carNumber: formData.carNumber });
        }
      }

      setAddModalOpen(false);
      setSuccessMsg('Added successfully');
      setTimeout(() => setSuccessMsg(''), 3000);
      await loadData(activeTab, subType);
    } catch (err) {
      console.error(err);
      setLookupFields(extractApiFieldErrors(err));
      setError(extractApiErrorMessage(err, 'Error creating item'));
    } finally {
      setSubmitting(false);
    }
  };

  // Submit Edit
  const handleUpdate = async (e) => {
    e.preventDefault();
    if (!selectedItem) return;
    try {
      setSubmitting(true);
      setError(''); setLookupFields({});
      if (activeTab === 'ports') {
        if (subType === 'ftl') {
          await opsService.updateFtlAirport(selectedItem.id, {
            name: formData.name,
            code: formData.code || null,
            isActive: formData.isActive
          });
        } else {
          await opsService.updatePort(selectedItem.id, {
            name: formData.name,
            code: formData.code || null,
            isActive: formData.isActive
          });
        }
      } else if (activeTab === 'destinations') {
        await opsService.updateDestination(selectedItem.id, {
          name: formData.name,
          isActive: formData.isActive
        });
      } else if (activeTab === 'terminals') {
        if (subType === 'ftl') {
          await opsService.updateFtlTerminal(selectedItem.id, {
            name: formData.name,
            isActive: formData.isActive
          });
        } else {
          await opsService.updatePortTerminal(selectedItem.id, {
            portId: formData.portId,
            name: formData.name,
            code: formData.code || null,
            arabicName: formData.arabicName || null,
            isActive: formData.isActive
          });
        }
      } else if (activeTab === 'drivers') {
        if (subType === 'ftl') {
          await opsService.updateFtlDriver(selectedItem.id, {
            name: formData.name,
            driverNumber: formData.driverNumber || null,
            mobileNumber: formData.mobileNumber || null,
            isActive: formData.isActive
          });
        } else {
          await opsService.updateDriver(selectedItem.id, {
            driverNumber: formData.driverNumber,
            name: formData.name,
            mobileNumber: formData.mobileNumber || null,
            isActive: formData.isActive
          });
        }
      } else if (activeTab === 'lines') {
        await opsService.updateShippingLine(selectedItem.id, {
          name: formData.name,
          abbreviation: formData.abbreviation || null,
          isActive: formData.isActive
        });
      } else if (activeTab === 'transporters') {
        if (subType === 'ftl') {
          await opsService.updateFtlTransporter(selectedItem.id, {
            name: formData.name,
            isActive: formData.isActive
          });
        } else {
          await opsService.updateTransporter(selectedItem.id, {
            name: formData.name,
            isActive: formData.isActive
          });
        }
      } else if (activeTab === 'vehicles') {
        if (subType === 'ftl') {
          await opsService.updateFtlVehicle(selectedItem.id, {
            plateNumber: formData.plateNumber || formData.carNumber,
            truckType: formData.truckType,
            ftlTransporterId: formData.ftlTransporterId || null,
            isActive: formData.isActive
          });
        } else {
          await opsService.updateVehicle(selectedItem.id, {
            carNumber: formData.carNumber,
            isActive: formData.isActive
          });
        }
      }

      setEditModalOpen(false);
      setSuccessMsg('Updated successfully');
      setTimeout(() => setSuccessMsg(''), 3000);
      await loadData(activeTab, subType);
    } catch (err) {
      console.error(err);
      setLookupFields(extractApiFieldErrors(err));
      setError(extractApiErrorMessage(err, 'Error updating item'));
    } finally {
      setSubmitting(false);
    }
  };

  // Submit Deactivate
  const handleDelete = async () => {
    if (!selectedItem || isDestinationsOnly) return;
    try {
      setSubmitting(true);
      setError(''); setLookupFields({});
      if (activeTab === 'ports') {
        if (subType === 'ftl') await opsService.deactivateFtlAirport(selectedItem.id);
        else await opsService.deactivatePort(selectedItem.id);
      } else if (activeTab === 'destinations') {
        await opsService.deactivateDestination(selectedItem.id);
      } else if (activeTab === 'terminals') {
        if (subType === 'ftl') await opsService.deactivateFtlTerminal(selectedItem.id);
        else await opsService.deactivatePortTerminal(selectedItem.id);
      } else if (activeTab === 'drivers') {
        if (subType === 'ftl') await opsService.deactivateFtlDriver(selectedItem.id);
        else await opsService.deactivateDriver(selectedItem.id);
      } else if (activeTab === 'lines') {
        await opsService.deactivateShippingLine(selectedItem.id);
      } else if (activeTab === 'transporters') {
        if (subType === 'ftl') await opsService.deactivateFtlTransporter(selectedItem.id);
        else await opsService.deactivateTransporter(selectedItem.id);
      } else if (activeTab === 'vehicles') {
        if (subType === 'ftl') await opsService.deactivateFtlVehicle(selectedItem.id);
        else await opsService.deactivateVehicle(selectedItem.id);
      }

      setDeleteModalOpen(false);
      setSuccessMsg('Deactivated successfully');
      setTimeout(() => setSuccessMsg(''), 3000);
      await loadData(activeTab, subType);
    } catch (err) {
      console.error(err);
      setError(extractApiErrorMessage(err, 'Error deactivating item'));
    } finally {
      setSubmitting(false);
    }
  };

  // Direct Activate / Restore (One-click)
  const handleDirectActivate = async (item) => {
    try {
      setSubmitting(true);
      setError(''); setLookupFields({});
      if (activeTab === 'ports') {
        if (subType === 'ftl') {
          await opsService.updateFtlAirport(item.id, { name: item.name, code: item.code || null, isActive: true });
        } else {
          await opsService.updatePort(item.id, { name: item.name, code: item.code || null, isActive: true });
        }
      } else if (activeTab === 'destinations') {
        await opsService.updateDestination(item.id, { name: item.name, isActive: true });
      } else if (activeTab === 'terminals') {
        if (subType === 'ftl') {
          await opsService.updateFtlTerminal(item.id, { name: item.name, isActive: true });
        } else {
          await opsService.updatePortTerminal(item.id, {
            portId: item.portId,
            name: item.name,
            code: item.code || null,
            arabicName: item.arabicName || null,
            isActive: true
          });
        }
      } else if (activeTab === 'drivers') {
        if (subType === 'ftl') {
          await opsService.updateFtlDriver(item.id, {
            name: item.name,
            driverNumber: item.driverNumber || null,
            mobileNumber: item.mobileNumber || null,
            isActive: true
          });
        } else {
          await opsService.updateDriver(item.id, {
            driverNumber: item.driverNumber,
            name: item.name,
            mobileNumber: item.mobileNumber || null,
            isActive: true
          });
        }
      } else if (activeTab === 'lines') {
        await opsService.updateShippingLine(item.id, { name: item.name, abbreviation: item.abbreviation || null, isActive: true });
      } else if (activeTab === 'transporters') {
        if (subType === 'ftl') {
          await opsService.updateFtlTransporter(item.id, { name: item.name, isActive: true });
        } else {
          await opsService.updateTransporter(item.id, { name: item.name, isActive: true });
        }
      } else if (activeTab === 'vehicles') {
        if (subType === 'ftl') {
          await opsService.updateFtlVehicle(item.id, {
            plateNumber: item.plateNumber,
            truckType: item.truckType,
            ftlTransporterId: item.ftlTransporterId || null,
            isActive: true
          });
        } else {
          await opsService.updateVehicle(item.id, { carNumber: item.carNumber, isActive: true });
        }
      }

      setSuccessMsg('Activated successfully.');
      setTimeout(() => setSuccessMsg(''), 3000);
      await loadData(activeTab, subType);
    } catch (err) {
      console.error(err);
      setError(extractApiErrorMessage(err, 'Error activating item'));
    } finally {
      setSubmitting(false);
    }
  };

  const currentTabObj = TABS.find((t) => t.key === activeTab);
  const currentEntityTitle = currentTabObj?.hasSubtype
    ? (subType === 'ftl' ? currentTabObj.ftlLabel : currentTabObj.fclLabel)
    : currentTabObj?.label;

  return (
    <DashboardPage className="ils-ops-lookups">
      {/* Header */}
      <DashboardPageHeader
        title={isDestinationsOnly ? 'Destinations' : 'Operations Master Data & Lookups'}
        description={isDestinationsOnly
          ? 'Add and edit destinations used in FTL Data Entry.'
          : 'Manage Ports & Airports, Air Terminals, Destinations, Drivers, Shipping Lines, Transporters, and Vehicles.'}
        actions={<DashboardButton variant="primary" icon={Plus} onClick={handleOpenAdd}>Add {currentEntityTitle}</DashboardButton>}
      />

      {/* Tabs */}
      <div className="ils-ops-tabs flex border-b border-brand-border overflow-x-auto">
        {visibleTabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => handleTabChange(tab.key)}
              className={`flex items-center gap-2 border-b-2 px-5 py-3 text-sm font-medium transition whitespace-nowrap ${isActive
                ? 'border-brand-primary text-brand-primary'
                : 'border-transparent text-brand-muted hover:border-brand-border hover:text-brand-text'
                }`}
            >
              <Icon size={16} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Sub-type Pills (FCL vs FTL) for split tabs */}
      {currentTabObj?.hasSubtype && (
        <div className="ils-ops-subtype flex flex-wrap items-center justify-between gap-3 border border-brand-border bg-brand-surface-tint p-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-brand-muted">
              Sector / Mode:
            </span>
            <div className="inline-flex rounded-lg border border-brand-border bg-brand-surface p-1 text-xs font-semibold shadow-2xs">
              <button
                type="button"
                onClick={() => handleSubTypeChange('fcl')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 transition ${subType === 'fcl'
                  ? 'bg-brand-primary text-brand-inverse font-bold shadow-xs'
                  : 'text-brand-muted hover:text-brand-primary-hover hover:bg-brand-surface-tint'
                  }`}
              >
                <span>🚢</span>
                <span>{currentTabObj.fclLabel}</span>
              </button>
              <button
                type="button"
                onClick={() => handleSubTypeChange('ftl')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 transition ${subType === 'ftl'
                  ? 'bg-brand-primary text-brand-inverse font-bold shadow-xs'
                  : 'text-brand-muted hover:text-brand-primary-hover hover:bg-brand-surface-tint'
                  }`}
              >
                <span>✈️ / 🚚</span>
                <span>{currentTabObj.ftlLabel}</span>
              </button>
            </div>
          </div>

          <div className="text-xs text-brand-muted hidden sm:block">
            Currently viewing: <strong className="text-brand-text">{currentEntityTitle}</strong>
          </div>
        </div>
      )}

      {/* Alerts */}
      {successMsg && (
        <div className="flex items-center gap-2 rounded-lg bg-brand-success-soft p-3 text-sm text-brand-success border border-brand-success-border">
          <CheckCircle2 size={16} className="text-brand-success shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}
      {error && (
        <div className="flex items-center justify-between gap-2 rounded-lg bg-brand-danger-soft p-3 text-sm text-brand-danger border border-brand-danger-border shadow-xs transition">
          <div className="flex items-center gap-2">
            <AlertCircle size={16} className="text-brand-danger shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => setError('')}
            className="text-brand-danger hover:text-brand-danger font-bold px-2 py-0.5 rounded cursor-pointer"
            title="Close"
          >
            ✕
          </button>
        </div>
      )}

      {/* Filters & Actions Bar */}
      <DashboardToolbar
        className="ils-ops-toolbar"
        actions={
          <>
            {/* Status Filters */}
            <div className="inline-flex rounded-lg border border-brand-border bg-brand-surface-tint p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() =>
                  handleStatusFilterChange('active')
                }
                className={`inline-flex items-center gap-1.5 border px-3 py-1.5 transition ${statusFilter === 'active'
                  ? 'bg-brand-success-soft text-brand-success border-brand-success-border font-bold'
                  : 'border-transparent text-brand-muted hover:text-brand-text'
                  }`}
                title="View Active items"
              >
                <CheckCircle2
                  size={13}
                  className="text-brand-success"
                />

                <span>Active</span>

                <span
                  className={`ml-0.5 px-1.5 py-0.2 text-[10px] ${statusFilter === 'active'
                    ? 'bg-brand-success-border text-brand-success'
                    : 'bg-brand-surface-muted/80 text-brand-muted'
                    }`}
                >
                  {activeCount}
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  handleStatusFilterChange('inactive')
                }
                className={`inline-flex items-center gap-1.5 border px-3 py-1.5 transition ${statusFilter === 'inactive'
                    ? 'bg-brand-danger-soft text-brand-danger border-brand-danger-border font-bold'
                    : 'border-transparent text-brand-muted hover:text-brand-danger'
                  }`}
                title="View Inactive items"
              >
                <XCircle
                  size={13}
                  className="text-brand-danger"
                />

                <span>Inactive</span>

                <span
                  className={`ml-0.5 px-1.5 py-0.2 text-[10px] ${statusFilter === 'inactive'
                      ? 'bg-brand-danger-border text-brand-danger'
                      : 'bg-brand-surface-muted/80 text-brand-muted'
                    }`}
                >
                  {inactiveCount}
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  handleStatusFilterChange('all')
                }
                className={`inline-flex items-center gap-1.5 border px-3 py-1.5 transition ${statusFilter === 'all'
                    ? 'bg-brand-surface-blue text-brand-primary border-brand-border font-bold'
                    : 'border-transparent text-brand-muted hover:text-brand-text'
                  }`}
              >
                <span>All</span>

                <span
                  className={`ml-0.5 px-1.5 py-0.2 text-[10px] ${statusFilter === 'all'
                      ? 'bg-brand-border text-brand-primary'
                      : 'bg-brand-surface-muted/80 text-brand-muted'
                    }`}
                >
                  {activeCount + inactiveCount}
                </span>
              </button>
            </div>

            {/* Refresh */}
            <DashboardButton
              variant="secondary"
              onClick={() =>
                loadData(
                  activeTab,
                  subType,
                  page,
                  pageSize,
                  debouncedSearch,
                  statusFilter
                )
              }
              disabled={loading}
            >
              <RefreshCw
                className={`h-4 w-4 ${loading ? 'animate-spin' : ''
                  }`}
              />

              Refresh
            </DashboardButton>
          </>
        }
      >
        <DashboardSearchField
          placeholder={`Search ${currentEntityTitle}...`}
          value={searchTerm}
          onChange={handleSearchChange}
          title={`Search ${currentEntityTitle}`}
        />
      </DashboardToolbar>

      {/* Table */}
      <DashboardTableSurface>
        <div className="ils-ops-table-wrapper">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-brand-muted">
              <thead className="border-b border-brand-border bg-brand-surface-tint text-xs font-semibold uppercase tracking-wider text-brand-muted">
                <tr>
                  {activeTab === 'ports' && (
                    subType === 'ftl' ? (
                      <>
                        <th className="px-6 py-3.5">Airport Name</th>
                        <th className="px-6 py-3.5">IATA / Airport Code</th>
                      </>
                    ) : (
                      <>
                        <th className="px-6 py-3.5">Sea Port Name</th>
                        <th className="px-6 py-3.5">Port Code</th>
                      </>
                    )
                  )}
                  {activeTab === 'destinations' && <th className="px-6 py-3.5">Destination Name</th>}
                  {activeTab === 'terminals' && (
                    subType === 'ftl' ? (
                      <th className="px-6 py-3.5">Terminal Name</th>
                    ) : (
                      <>
                        <th className="px-6 py-3.5">Sea Port</th>
                        <th className="px-6 py-3.5">Terminal Name</th>
                        <th className="px-6 py-3.5">Code</th>
                        <th className="px-6 py-3.5">Arabic Name</th>
                      </>
                    )
                  )}
                  {activeTab === 'drivers' && (
                    subType === 'ftl' ? (
                      <>
                        <th className="px-6 py-3.5">Driver Name</th>
                        <th className="px-6 py-3.5">Driver #</th>
                        <th className="px-6 py-3.5">Mobile Number</th>
                      </>
                    ) : (
                      <>
                        <th className="px-6 py-3.5">Driver #</th>
                        <th className="px-6 py-3.5">Driver Name</th>
                        <th className="px-6 py-3.5">Mobile Number</th>
                      </>
                    )
                  )}
                  {activeTab === 'lines' && (
                    <>
                      <th className="px-6 py-3.5">Abbreviation</th>
                      <th className="px-6 py-3.5">Shipping Line Name</th>
                    </>
                  )}
                  {activeTab === 'transporters' && (
                    <th className="px-6 py-3.5">Transporter Name</th>
                  )}
                  {activeTab === 'vehicles' && (
                    subType === 'ftl' ? (
                      <>
                        <th className="px-6 py-3.5">Plate Number</th>
                        <th className="px-6 py-3.5">Truck Type</th>
                        <th className="px-6 py-3.5">Transporter</th>
                      </>
                    ) : (
                      <th className="px-6 py-3.5">Car Number / Plate</th>
                    )
                  )}

                  <th className="px-6 py-3.5">Status</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-border">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center text-brand-neutral">
                      <RefreshCw className="mx-auto h-6 w-6 animate-spin text-brand-primary mb-2" />
                      Loading {currentEntityTitle}...
                    </td>
                  </tr>
                ) : data.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center text-brand-neutral">
                      No {statusFilter === 'active' ? 'active ' : statusFilter === 'inactive' ? 'inactive ' : ''}
                      {currentEntityTitle} found.
                    </td>
                  </tr>
                ) : (
                  data.map((item) => (
                    <tr key={item.id} className="hover:bg-brand-surface-tint/80 transition">
                      {activeTab === 'ports' && (
                        <>
                          <td className="px-6 py-3.5 font-medium text-brand-text">{item.name}</td>
                          <td className="px-6 py-3.5 font-mono text-xs text-brand-primary-hover font-bold">{item.code || '-'}</td>
                        </>
                      )}
                      {activeTab === 'destinations' && (
                        <td className="px-6 py-3.5 font-medium text-brand-text">{item.name}</td>
                      )}
                      {activeTab === 'terminals' && (
                        subType === 'ftl' ? (
                          <td className="px-6 py-3.5 font-medium text-brand-text">{item.name}</td>
                        ) : (
                          <>
                            <td className="px-6 py-3.5 text-brand-text">
                              <span className="font-medium text-brand-text">{item.portName || '-'}</span>
                              {item.portCode ? (
                                <span className="ml-1.5 font-mono text-xs text-brand-primary-hover font-bold">({item.portCode})</span>
                              ) : null}
                            </td>
                            <td className="px-6 py-3.5 font-medium text-brand-text">{item.name}</td>
                            <td className="px-6 py-3.5 font-mono text-xs text-brand-primary-hover font-bold">{item.code || '-'}</td>
                            <td className="px-6 py-3.5 text-brand-muted" dir="rtl">{item.arabicName || '-'}</td>
                          </>
                        )
                      )}
                      {activeTab === 'drivers' && (
                        subType === 'ftl' ? (
                          <>
                            <td className="px-6 py-3.5 font-medium text-brand-text">{item.name}</td>
                            <td className="px-6 py-3.5 font-mono text-xs text-brand-text">{item.driverNumber || '-'}</td>
                            <td className="px-6 py-3.5 text-brand-muted">{item.mobileNumber || '-'}</td>
                          </>
                        ) : (
                          <>
                            <td className="px-6 py-3.5 font-mono text-xs text-brand-text">{item.driverNumber}</td>
                            <td className="px-6 py-3.5 font-medium text-brand-text">{item.name}</td>
                            <td className="px-6 py-3.5 text-brand-muted">{item.mobileNumber || '-'}</td>
                          </>
                        )
                      )}
                      {activeTab === 'lines' && (
                        <>
                          <td className="px-6 py-3.5 font-mono text-xs font-bold text-brand-primary-hover">{item.abbreviation || '-'}</td>
                          <td className="px-6 py-3.5 font-medium text-brand-text">{item.name}</td>
                        </>
                      )}
                      {activeTab === 'transporters' && (
                        <td className="px-6 py-3.5 font-medium text-brand-text">{item.name}</td>
                      )}
                      {activeTab === 'vehicles' && (
                        subType === 'ftl' ? (
                          <>
                            <td className="px-6 py-3.5 font-bold text-brand-text tracking-wide">{item.plateNumber}</td>
                            <td className="px-6 py-3.5">
                              <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-brand-surface-blue text-brand-primary-hover border border-brand-border">
                                {item.truckType || 'Jambo 6m'}
                              </span>
                            </td>
                            <td className="px-6 py-3.5 text-brand-text font-medium">{item.transporterName || '-'}</td>
                          </>
                        ) : (
                          <td className="px-6 py-3.5 font-bold text-brand-text tracking-wide">{item.carNumber}</td>
                        )
                      )}

                      <td className="px-6 py-3.5">
                        {(() => {
                          const isItemActive = item.isActive !== false && !item.isDeleted;
                          return (
                            <DashboardStatusBadge tone={isItemActive ? 'positive' : 'negative'}>
                              {isItemActive ? 'Active' : 'Inactive'}
                            </DashboardStatusBadge>
                          );
                        })()}
                      </td>

                      <td className="px-6 py-3.5 text-right">
                        {(() => {
                          const isItemActive = item.isActive !== false && !item.isDeleted;
                          const canDeactivate = isItemActive && !isDestinationsOnly;
                          return (
                            <div className="relative inline-flex justify-end">
                              <button
                                type="button"
                                id={`ops-actions-${activeTab}-${subType}-${item.id}`}
                                className="ils-dashboard-action-trigger"
                                aria-label={`Actions for ${item.name || item.plateNumber || item.carNumber || item.driverNumber || 'item'}`}
                                aria-expanded={openActionId === item.id}
                                onClick={() => setOpenActionId((current) => current === item.id ? null : item.id)}
                              >
                                <Ellipsis size={19} />
                              </button>
                              {openActionId === item.id && (
                                <>
                                  <button type="button" className="fixed inset-0 z-[999] cursor-default" aria-label="Close actions" onClick={() => setOpenActionId(null)} />
                                  <DashboardActionMenu anchorId={`ops-actions-${activeTab}-${subType}-${item.id}`}>
                                    <DashboardActionItem action="edit" onClick={() => { setOpenActionId(null); handleOpenEdit(item); }} />
                                    {canDeactivate && (
                                      <>
                                        <div className="ils-dashboard-action-separator" />
                                        <DashboardActionItem action="deactivate" onClick={() => { setOpenActionId(null); handleOpenDelete(item); }} />
                                      </>
                                    )}
                                    {!isItemActive && (
                                      <>
                                        <div className="ils-dashboard-action-separator" />
                                        <DashboardActionItem action="activate" disabled={submitting} onClick={() => { setOpenActionId(null); handleDirectActivate(item); }} />
                                      </>
                                    )}
                                  </DashboardActionMenu>
                                </>
                              )}
                            </div>
                          );
                        })()}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

      </DashboardTableSurface>

      {/* Pagination Controls */}
      {!loading && totalCount > 0 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 px-4 py-3 bg-brand-surface border border-brand-border rounded-xl shadow-2xs mt-3">
          <div className="text-xs text-brand-muted flex flex-wrap items-center gap-2">
            <span>
              Showing <span className="font-bold text-brand-text">{totalCount === 0 ? 0 : ((page - 1) * pageSize) + 1}</span> to{' '}
              <span className="font-bold text-brand-text">{Math.min(page * pageSize, totalCount)}</span> of{' '}
              <span className="font-bold text-brand-text">{totalCount.toLocaleString()}</span> entries
            </span>
            <span className="text-brand-neutral">|</span>
            <label className="flex items-center gap-1.5 text-brand-muted">
              <span>Per page:</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
                className="rounded border border-brand-border bg-brand-surface-tint px-2 py-1 text-xs font-semibold text-brand-text outline-none focus:border-brand-accent cursor-pointer"
              >
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
                <option value={200}>200</option>
              </select>
            </label>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage(1)}
              className="p-1.5 rounded-lg border border-brand-border text-brand-muted hover:bg-brand-surface-tint disabled:opacity-40 disabled:cursor-not-allowed transition"
              title="First Page"
            >
              <ChevronsLeft size={16} />
            </button>
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="p-1.5 rounded-lg border border-brand-border text-brand-muted hover:bg-brand-surface-tint disabled:opacity-40 disabled:cursor-not-allowed transition"
              title="Previous Page"
            >
              <ChevronLeft size={16} />
            </button>

            <div className="flex items-center gap-1 px-2 text-xs font-medium text-brand-text">
              <span>Page</span>
              <input
                type="number"
                min={1}
                max={totalPages}
                value={page}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10);
                  if (!isNaN(val) && val >= 1 && val <= totalPages) {
                    setPage(val);
                  }
                }}
                className="w-14 rounded border border-brand-border bg-brand-surface px-1.5 py-1 text-center text-xs font-bold text-brand-text outline-none focus:border-brand-accent"
              />
              <span>of {totalPages.toLocaleString()}</span>
            </div>

            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="p-1.5 rounded-lg border border-brand-border text-brand-muted hover:bg-brand-surface-tint disabled:opacity-40 disabled:cursor-not-allowed transition"
              title="Next Page"
            >
              <ChevronRight size={16} />
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage(totalPages)}
              className="p-1.5 rounded-lg border border-brand-border text-brand-muted hover:bg-brand-surface-tint disabled:opacity-40 disabled:cursor-not-allowed transition"
              title="Last Page"
            >
              <ChevronsRight size={16} />
            </button>
          </div>
        </div>
      )}

      {/* ----------------- ADD MODAL ----------------- */}
      {addModalOpen && (
        <div className="ils-dashboard-modal-overlay">
          <div className="ils-dashboard-modal-panel ils-ops-modal ils-ops-modal--form">
            <div className="ils-dashboard-modal-header flex items-center justify-between">
              <h3 className="text-lg font-bold text-brand-text">Add New {currentEntityTitle}</h3>
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="rounded-lg p-1 text-brand-neutral hover:bg-brand-surface-muted"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreate} className="ils-ops-modal-form space-y-4">
              {error && <div role="alert" className="border border-brand-danger-border bg-brand-danger-soft p-3 text-sm text-brand-danger">{error}</div>}
              {activeTab === 'ports' && (
                subType === 'ftl' ? (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-brand-text mb-1">Airport Name *</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Cairo International Airport, Borg El Arab"
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        className="w-full rounded-lg border border-brand-border px-3 py-2 text-sm focus:border-brand-accent focus:outline-none"
                      />
                      <ApiFieldError errors={lookupFields} field={"name"} />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-brand-text mb-1">Airport / IATA Code</label>
                      <input
                        type="text"
                        placeholder="e.g. CAI, HBE, LXR, ASW, SSH"
                        value={formData.code}
                        onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                        className="w-full rounded-lg border border-brand-border px-3 py-2 text-sm focus:border-brand-accent focus:outline-none uppercase"
                      />
                      <ApiFieldError errors={lookupFields} field={"code"} />
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-brand-text mb-1">Port Name *</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Alexandria, Port Said, Dekheila"
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        className="w-full rounded-lg border border-brand-border px-3 py-2 text-sm focus:border-brand-accent focus:outline-none"
                      />
                      <ApiFieldError errors={lookupFields} field={"name"} />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-brand-text mb-1">Port Code</label>
                      <input
                        type="text"
                        placeholder="e.g. EGALY, EGPSD"
                        value={formData.code}
                        onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                        className="w-full rounded-lg border border-brand-border px-3 py-2 text-sm focus:border-brand-accent focus:outline-none uppercase"
                      />
                      <ApiFieldError errors={lookupFields} field={"code"} />
                    </div>
                  </>
                )
              )}

              {activeTab === 'destinations' && (
                <div>
                  <label className="block text-xs font-semibold text-brand-text mb-1">Destination Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 10th of Ramadan, 6th of October"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full rounded-lg border border-brand-border px-3 py-2 text-sm focus:border-brand-accent focus:outline-none"
                  />
                  <ApiFieldError errors={lookupFields} field={"name"} />
                </div>
              )}

              {activeTab === 'terminals' && (
                subType === 'ftl' ? (
                  <div>
                    <label className="block text-xs font-semibold text-brand-text mb-1">Terminal Name *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. CACC Terminal, Cairo Cargo Village, EgyptAir Cargo Terminal"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      className="w-full rounded-lg border border-brand-border px-3 py-2 text-sm focus:border-brand-accent focus:outline-none"
                    />
                    <ApiFieldError errors={lookupFields} field={"name"} />
                  </div>
                ) : (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-brand-text mb-1">Sea Port *</label>
                      <select
                        required
                        value={formData.portId}
                        onChange={(e) => setFormData({ ...formData, portId: e.target.value })}
                        className="w-full rounded-lg border border-brand-border px-3 py-2 text-sm focus:border-brand-accent focus:outline-none bg-brand-surface"
                      >
                        <option value="">-- Select Sea Port --</option>
                        {fclPortsList.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}{p.code ? ` (${p.code})` : ''}
                          </option>
                        ))}
                      </select>
                      <ApiFieldError errors={lookupFields} field={"portId"} />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-brand-text mb-1">Terminal Name *</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Trans Misr Terminal, DP World Sokhna"
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        className="w-full rounded-lg border border-brand-border px-3 py-2 text-sm focus:border-brand-accent focus:outline-none"
                      />
                      <ApiFieldError errors={lookupFields} field={"name"} />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-brand-text mb-1">Terminal Code</label>
                      <input
                        type="text"
                        placeholder="e.g. TMT, DPW, SCCT"
                        value={formData.code}
                        onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                        className="w-full rounded-lg border border-brand-border px-3 py-2 text-sm focus:border-brand-accent focus:outline-none uppercase"
                      />
                      <ApiFieldError errors={lookupFields} field={"code"} />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-brand-text mb-1">Arabic Name (optional)</label>
                      <input
                        type="text"
                        dir="rtl"
                        placeholder="مثال: محطة تحيا مصر متعددة الأغراض"
                        value={formData.arabicName}
                        onChange={(e) => setFormData({ ...formData, arabicName: e.target.value })}
                        className="w-full rounded-lg border border-brand-border px-3 py-2 text-sm focus:border-brand-accent focus:outline-none"
                      />
                      <ApiFieldError errors={lookupFields} field={"arabicName"} />
                    </div>
                  </>
                )
              )}

              {activeTab === 'drivers' && (
                subType === 'ftl' ? (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-brand-text mb-1">Driver Full Name *</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Ahmed Mahmoud"
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        className="w-full rounded-lg border border-brand-border px-3 py-2 text-sm focus:border-brand-accent focus:outline-none"
                      />
                      <ApiFieldError errors={lookupFields} field={"name"} />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-brand-text mb-1">Driver / License Number</label>
                      <input
                        type="text"
                        placeholder="e.g. DRV-01, 105"
                        value={formData.driverNumber}
                        onChange={(e) => setFormData({ ...formData, driverNumber: e.target.value })}
                        className="w-full rounded-lg border border-brand-border px-3 py-2 text-sm focus:border-brand-accent focus:outline-none"
                      />
                      <ApiFieldError errors={lookupFields} field={"driverNumber"} />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-brand-text mb-1">Mobile Number</label>
                      <input
                        type="text"
                        placeholder="e.g. 01012345678"
                        value={formData.mobileNumber}
                        onChange={(e) => setFormData({ ...formData, mobileNumber: e.target.value })}
                        className="w-full rounded-lg border border-brand-border px-3 py-2 text-sm focus:border-brand-accent focus:outline-none"
                      />
                      <ApiFieldError errors={lookupFields} field={"mobileNumber"} />
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-brand-text mb-1">Driver Number / Code *</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. DRV-01, 105"
                        value={formData.driverNumber}
                        onChange={(e) => setFormData({ ...formData, driverNumber: e.target.value })}
                        className="w-full rounded-lg border border-brand-border px-3 py-2 text-sm focus:border-brand-accent focus:outline-none"
                      />
                      <ApiFieldError errors={lookupFields} field={"driverNumber"} />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-brand-text mb-1">Driver Full Name *</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Ahmed Mahmoud"
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        className="w-full rounded-lg border border-brand-border px-3 py-2 text-sm focus:border-brand-accent focus:outline-none"
                      />
                      <ApiFieldError errors={lookupFields} field={"name"} />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-brand-text mb-1">Mobile Number</label>
                      <input
                        type="text"
                        placeholder="e.g. 01012345678"
                        value={formData.mobileNumber}
                        onChange={(e) => setFormData({ ...formData, mobileNumber: e.target.value })}
                        className="w-full rounded-lg border border-brand-border px-3 py-2 text-sm focus:border-brand-accent focus:outline-none"
                      />
                      <ApiFieldError errors={lookupFields} field={"mobileNumber"} />
                    </div>
                  </>
                )
              )}

              {activeTab === 'lines' && (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-brand-text mb-1">Abbreviation / Code</label>
                    <input
                      type="text"
                      placeholder="e.g. MSC, MSK, CMA, HPL"
                      value={formData.abbreviation}
                      onChange={(e) => setFormData({ ...formData, abbreviation: e.target.value })}
                      className="w-full rounded-lg border border-brand-border px-3 py-2 text-sm focus:border-brand-accent focus:outline-none mb-3"
                    />
                    <ApiFieldError errors={lookupFields} field={"abbreviation"} />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-brand-text mb-1">Shipping Line Name *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Mediterranean Shipping Company"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      className="w-full rounded-lg border border-brand-border px-3 py-2 text-sm focus:border-brand-accent focus:outline-none"
                    />
                    <ApiFieldError errors={lookupFields} field={"name"} />
                  </div>
                </>
              )}

              {activeTab === 'transporters' && (
                <div>
                  <label className="block text-xs font-semibold text-brand-text mb-1">
                    {subType === 'ftl' ? 'FTL Transporter Name *' : 'Transporter / Contractor Name *'}
                  </label>
                  <input
                    type="text"
                    required
                    placeholder={subType === 'ftl' ? 'e.g. EURO, ALRihab, ALDAMNHORY, TAQA' : 'e.g. Egyptian Transport Co.'}
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full rounded-lg border border-brand-border px-3 py-2 text-sm focus:border-brand-accent focus:outline-none"
                  />
                  <ApiFieldError errors={lookupFields} field={"name"} />
                </div>
              )}

              {activeTab === 'vehicles' && (
                subType === 'ftl' ? (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-brand-text mb-1">Plate Number *</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. 1234 أ ب ج / 789 XYZ"
                        value={formData.plateNumber}
                        onChange={(e) => setFormData({ ...formData, plateNumber: e.target.value })}
                        className="w-full rounded-lg border border-brand-border px-3 py-2 text-sm focus:border-brand-accent focus:outline-none"
                      />
                      <ApiFieldError errors={lookupFields} field={"plateNumber"} />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-brand-text mb-1">Truck Type *</label>
                      <select
                        value={formData.truckType}
                        onChange={(e) => setFormData({ ...formData, truckType: e.target.value })}
                        className="w-full rounded-lg border border-brand-border px-3 py-2 text-sm focus:border-brand-accent focus:outline-none"
                      >
                        {FTL_TRUCK_TYPES.map((t) => (
                          <option key={t.value} value={t.value}>{t.label}</option>
                        ))}
                      </select>
                      <ApiFieldError errors={lookupFields} field={"truckType"} />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-brand-text mb-1">Associated Transporter</label>
                      <select
                        value={formData.ftlTransporterId}
                        onChange={(e) => setFormData({ ...formData, ftlTransporterId: e.target.value })}
                        className="w-full rounded-lg border border-brand-border px-3 py-2 text-sm focus:border-brand-accent focus:outline-none"
                      >
                        <option value="">-- None / Independent --</option>
                        {ftlTransportersList.map((tr) => (
                          <option key={tr.id} value={tr.id}>{tr.name}</option>
                        ))}
                      </select>
                      <ApiFieldError errors={lookupFields} field={"ftlTransporterId"} />
                    </div>
                  </>
                ) : (
                  <div>
                    <label className="block text-xs font-semibold text-brand-text mb-1">Car Number / Plate *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. ABC 123 / 1234 XYZ"
                      value={formData.carNumber}
                      onChange={(e) => setFormData({ ...formData, carNumber: e.target.value })}
                      className="w-full rounded-lg border border-brand-border px-3 py-2 text-sm focus:border-brand-accent focus:outline-none"
                    />
                    <ApiFieldError errors={lookupFields} field={"carNumber"} />
                  </div>
                )
              )}

              <div className="ils-dashboard-modal-footer">
                <button
                  type="button"
                  onClick={() => setAddModalOpen(false)}
                  className="rounded-lg border border-brand-border px-4 py-2 text-sm font-medium text-brand-muted hover:bg-brand-surface-tint"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-brand-primary px-4 py-2 text-sm font-semibold text-brand-inverse hover:bg-brand-primary-hover disabled:opacity-50"
                >
                  {submitting ? 'Creating...' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ----------------- EDIT MODAL ----------------- */}
      {editModalOpen && selectedItem && (
        <div className="ils-dashboard-modal-overlay">
          <div className="ils-dashboard-modal-panel ils-ops-modal ils-ops-modal--form">
            <div className="ils-dashboard-modal-header flex items-center justify-between">
              <h3 className="text-lg font-bold text-brand-text">Edit {currentEntityTitle}</h3>
              <button
                type="button"
                onClick={() => setEditModalOpen(false)}
                className="rounded-lg p-1 text-brand-neutral hover:bg-brand-surface-muted"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleUpdate} className="ils-ops-modal-form space-y-4">
              {error && <div role="alert" className="border border-brand-danger-border bg-brand-danger-soft p-3 text-sm text-brand-danger">{error}</div>}
              {activeTab === 'ports' && (
                subType === 'ftl' ? (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-brand-text mb-1">Airport Name *</label>
                      <input
                        type="text"
                        required
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        className="w-full rounded-lg border border-brand-border px-3 py-2 text-sm focus:border-brand-accent focus:outline-none"
                      />
                      <ApiFieldError errors={lookupFields} field={"name"} />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-brand-text mb-1">Airport / IATA Code</label>
                      <input
                        type="text"
                        value={formData.code}
                        onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                        className="w-full rounded-lg border border-brand-border px-3 py-2 text-sm focus:border-brand-accent focus:outline-none uppercase"
                      />
                      <ApiFieldError errors={lookupFields} field={"code"} />
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-brand-text mb-1">Port Name *</label>
                      <input
                        type="text"
                        required
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        className="w-full rounded-lg border border-brand-border px-3 py-2 text-sm focus:border-brand-accent focus:outline-none"
                      />
                      <ApiFieldError errors={lookupFields} field={"name"} />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-brand-text mb-1">Port Code</label>
                      <input
                        type="text"
                        value={formData.code}
                        onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                        className="w-full rounded-lg border border-brand-border px-3 py-2 text-sm focus:border-brand-accent focus:outline-none uppercase"
                      />
                      <ApiFieldError errors={lookupFields} field={"code"} />
                    </div>
                  </>
                )
              )}

              {activeTab === 'destinations' && (
                <div>
                  <label className="block text-xs font-semibold text-brand-text mb-1">Destination Name *</label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full rounded-lg border border-brand-border px-3 py-2 text-sm focus:border-brand-accent focus:outline-none"
                  />
                  <ApiFieldError errors={lookupFields} field={"name"} />
                </div>
              )}

              {activeTab === 'terminals' && (
                subType === 'ftl' ? (
                  <div>
                    <label className="block text-xs font-semibold text-brand-text mb-1">Terminal Name *</label>
                    <input
                      type="text"
                      required
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      className="w-full rounded-lg border border-brand-border px-3 py-2 text-sm focus:border-brand-accent focus:outline-none"
                    />
                    <ApiFieldError errors={lookupFields} field={"name"} />
                  </div>
                ) : (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-brand-text mb-1">Sea Port *</label>
                      <select
                        required
                        value={formData.portId}
                        onChange={(e) => setFormData({ ...formData, portId: e.target.value })}
                        className="w-full rounded-lg border border-brand-border px-3 py-2 text-sm focus:border-brand-accent focus:outline-none bg-brand-surface"
                      >
                        <option value="">-- Select Sea Port --</option>
                        {fclPortsList.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}{p.code ? ` (${p.code})` : ''}
                          </option>
                        ))}
                      </select>
                      <ApiFieldError errors={lookupFields} field={"portId"} />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-brand-text mb-1">Terminal Name *</label>
                      <input
                        type="text"
                        required
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        className="w-full rounded-lg border border-brand-border px-3 py-2 text-sm focus:border-brand-accent focus:outline-none"
                      />
                      <ApiFieldError errors={lookupFields} field={"name"} />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-brand-text mb-1">Terminal Code</label>
                      <input
                        type="text"
                        value={formData.code}
                        onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                        className="w-full rounded-lg border border-brand-border px-3 py-2 text-sm focus:border-brand-accent focus:outline-none uppercase"
                      />
                      <ApiFieldError errors={lookupFields} field={"code"} />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-brand-text mb-1">Arabic Name (optional)</label>
                      <input
                        type="text"
                        dir="rtl"
                        value={formData.arabicName}
                        onChange={(e) => setFormData({ ...formData, arabicName: e.target.value })}
                        className="w-full rounded-lg border border-brand-border px-3 py-2 text-sm focus:border-brand-accent focus:outline-none"
                      />
                      <ApiFieldError errors={lookupFields} field={"arabicName"} />
                    </div>
                  </>
                )
              )}

              {activeTab === 'drivers' && (
                subType === 'ftl' ? (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-brand-text mb-1">Driver Full Name *</label>
                      <input
                        type="text"
                        required
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        className="w-full rounded-lg border border-brand-border px-3 py-2 text-sm focus:border-brand-accent focus:outline-none"
                      />
                      <ApiFieldError errors={lookupFields} field={"name"} />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-brand-text mb-1">Driver / License Number</label>
                      <input
                        type="text"
                        value={formData.driverNumber}
                        onChange={(e) => setFormData({ ...formData, driverNumber: e.target.value })}
                        className="w-full rounded-lg border border-brand-border px-3 py-2 text-sm focus:border-brand-accent focus:outline-none"
                      />
                      <ApiFieldError errors={lookupFields} field={"driverNumber"} />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-brand-text mb-1">Mobile Number</label>
                      <input
                        type="text"
                        value={formData.mobileNumber}
                        onChange={(e) => setFormData({ ...formData, mobileNumber: e.target.value })}
                        className="w-full rounded-lg border border-brand-border px-3 py-2 text-sm focus:border-brand-accent focus:outline-none"
                      />
                      <ApiFieldError errors={lookupFields} field={"mobileNumber"} />
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-brand-text mb-1">Driver Number / Code *</label>
                      <input
                        type="text"
                        required
                        value={formData.driverNumber}
                        onChange={(e) => setFormData({ ...formData, driverNumber: e.target.value })}
                        className="w-full rounded-lg border border-brand-border px-3 py-2 text-sm focus:border-brand-accent focus:outline-none"
                      />
                      <ApiFieldError errors={lookupFields} field={"driverNumber"} />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-brand-text mb-1">Driver Full Name *</label>
                      <input
                        type="text"
                        required
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        className="w-full rounded-lg border border-brand-border px-3 py-2 text-sm focus:border-brand-accent focus:outline-none"
                      />
                      <ApiFieldError errors={lookupFields} field={"name"} />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-brand-text mb-1">Mobile Number</label>
                      <input
                        type="text"
                        value={formData.mobileNumber}
                        onChange={(e) => setFormData({ ...formData, mobileNumber: e.target.value })}
                        className="w-full rounded-lg border border-brand-border px-3 py-2 text-sm focus:border-brand-accent focus:outline-none"
                      />
                      <ApiFieldError errors={lookupFields} field={"mobileNumber"} />
                    </div>
                  </>
                )
              )}

              {activeTab === 'lines' && (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-brand-text mb-1">Abbreviation / Code</label>
                    <input
                      type="text"
                      placeholder="e.g. MSC, MSK, CMA"
                      value={formData.abbreviation}
                      onChange={(e) => setFormData({ ...formData, abbreviation: e.target.value })}
                      className="w-full rounded-lg border border-brand-border px-3 py-2 text-sm focus:border-brand-accent focus:outline-none mb-3"
                    />
                    <ApiFieldError errors={lookupFields} field={"abbreviation"} />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-brand-text mb-1">Shipping Line Name *</label>
                    <input
                      type="text"
                      required
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      className="w-full rounded-lg border border-brand-border px-3 py-2 text-sm focus:border-brand-accent focus:outline-none"
                    />
                    <ApiFieldError errors={lookupFields} field={"name"} />
                  </div>
                </>
              )}

              {activeTab === 'transporters' && (
                <div>
                  <label className="block text-xs font-semibold text-brand-text mb-1">Transporter Name *</label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full rounded-lg border border-brand-border px-3 py-2 text-sm focus:border-brand-accent focus:outline-none"
                  />
                  <ApiFieldError errors={lookupFields} field={"name"} />
                </div>
              )}

              {activeTab === 'vehicles' && (
                subType === 'ftl' ? (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-brand-text mb-1">Plate Number *</label>
                      <input
                        type="text"
                        required
                        value={formData.plateNumber}
                        onChange={(e) => setFormData({ ...formData, plateNumber: e.target.value })}
                        className="w-full rounded-lg border border-brand-border px-3 py-2 text-sm focus:border-brand-accent focus:outline-none"
                      />
                      <ApiFieldError errors={lookupFields} field={"plateNumber"} />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-brand-text mb-1">Truck Type *</label>
                      <select
                        value={formData.truckType}
                        onChange={(e) => setFormData({ ...formData, truckType: e.target.value })}
                        className="w-full rounded-lg border border-brand-border px-3 py-2 text-sm focus:border-brand-accent focus:outline-none"
                      >
                        {FTL_TRUCK_TYPES.map((t) => (
                          <option key={t.value} value={t.value}>{t.label}</option>
                        ))}
                      </select>
                      <ApiFieldError errors={lookupFields} field={"truckType"} />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-brand-text mb-1">Associated Transporter</label>
                      <select
                        value={formData.ftlTransporterId}
                        onChange={(e) => setFormData({ ...formData, ftlTransporterId: e.target.value })}
                        className="w-full rounded-lg border border-brand-border px-3 py-2 text-sm focus:border-brand-accent focus:outline-none"
                      >
                        <option value="">-- None / Independent --</option>
                        {ftlTransportersList.map((tr) => (
                          <option key={tr.id} value={tr.id}>{tr.name}</option>
                        ))}
                      </select>
                      <ApiFieldError errors={lookupFields} field={"ftlTransporterId"} />
                    </div>
                  </>
                ) : (
                  <div>
                    <label className="block text-xs font-semibold text-brand-text mb-1">Car Number / Plate *</label>
                    <input
                      type="text"
                      required
                      value={formData.carNumber}
                      onChange={(e) => setFormData({ ...formData, carNumber: e.target.value })}
                      className="w-full rounded-lg border border-brand-border px-3 py-2 text-sm focus:border-brand-accent focus:outline-none"
                    />
                    <ApiFieldError errors={lookupFields} field={"carNumber"} />
                  </div>
                )
              )}

              {/* Active Toggle */}
              <div className="flex items-center gap-3 pt-2">
                <input
                  type="checkbox"
                  id="isActiveToggle"
                  checked={formData.isActive}
                  onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                  className="h-4 w-4 rounded border-brand-border text-brand-primary focus:ring-brand-accent"
                />
                <label htmlFor="isActiveToggle" className="text-sm font-semibold text-brand-text cursor-pointer">
                  Is Active (Available in lists and operations)
                </label>
              </div>

              <div className="ils-dashboard-modal-footer">
                <button
                  type="button"
                  onClick={() => setEditModalOpen(false)}
                  className="rounded-lg border border-brand-border px-4 py-2 text-sm font-medium text-brand-muted hover:bg-brand-surface-tint"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-brand-primary px-4 py-2 text-sm font-semibold text-brand-inverse hover:bg-brand-primary-hover disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ----------------- DELETE / DEACTIVATE MODAL ----------------- */}
      {deleteModalOpen && selectedItem && (
        <div className="ils-dashboard-modal-overlay">
          <div className="ils-dashboard-modal-panel ils-ops-modal ils-ops-modal--confirm">
            <div className="ils-dashboard-modal-header flex items-center gap-3 text-brand-danger">
              <div className="rounded-full bg-brand-danger-soft p-2">
                <AlertCircle size={22} />
              </div>
              <h3 className="text-lg font-bold text-brand-text">Deactivate {currentEntityTitle}?</h3>
            </div>

            <p className="mt-3 text-sm text-brand-muted">
              Are you sure you want to deactivate and soft-delete{' '}
              <strong className="text-brand-text">
                {selectedItem.name || selectedItem.plateNumber || selectedItem.carNumber || selectedItem.driverNumber}
              </strong>
              ? It will be marked as inactive and archived with your audit stamp.
            </p>

            <div className="ils-dashboard-modal-footer">
              <button
                type="button"
                onClick={() => setDeleteModalOpen(false)}
                className="rounded-lg border border-brand-border px-4 py-2 text-sm font-medium text-brand-muted hover:bg-brand-surface-tint"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleDelete}
                className="rounded-lg bg-brand-danger px-4 py-2 text-sm font-semibold text-brand-inverse hover:bg-brand-danger disabled:opacity-50"
              >
                {submitting ? 'Deactivating...' : 'Yes, Deactivate'}
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardPage>
  );
}
