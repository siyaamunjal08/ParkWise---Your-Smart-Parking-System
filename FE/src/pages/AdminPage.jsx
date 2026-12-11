import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AdminLocationsTable from '../components/admin/AdminLocationsTable';
import AdminPinPickerMap from '../components/admin/AdminPinPickerMap';
import AdminSlotsTable from '../components/admin/AdminSlotsTable';
import ConfirmModal from '../components/common/ConfirmModal';
import EmptyState from '../components/common/EmptyState';
import ErrorState from '../components/common/ErrorState';
import LoadingSpinner from '../components/common/LoadingSpinner';
import Modal from '../components/common/Modal';
import Pagination from '../components/common/Pagination';
import StatusBadge from '../components/common/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import adminService from '../services/adminService';
import { formatDateTime, formatPaiseToRupees, getVehicleTypeLabel } from '../utils/formatters';
import {
  KNOWN_FACILITY_OPTIONS,
  KNOWN_FACILITY_VALUES,
  KNOWN_SLOT_FEATURE_OPTIONS,
  KNOWN_SLOT_FEATURE_VALUES,
  buildLocationPayload,
  buildSlotPayload,
  convertRupeesToPaise,
  mergePreservedItems,
  validateCoordinates,
  validatePhone,
  validateVehicleType,
} from '../utils/validation';

const ADMIN_TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'locations', label: 'Locations' },
  { id: 'slots', label: 'Slot Inventory' },
  { id: 'bookings', label: 'Bookings' },
];

const LOCATIONS_PAGE_SIZE = 20;
const BOOKINGS_PAGE_SIZE = 10;

const INITIAL_SUMMARY = {
  locations: { total: 0, draft: 0, active: 0, closed: 0, archived: 0 },
  slots: { total: 0, enabled: 0, maintenance: 0, archived: 0 },
  users: { total: 0 },
  bookings: { total: 0, active: 0, completed: 0, cancelled: 0 },
};

const INITIAL_LOCATION_FORM = {
  name: '',
  category: 'mall',
  address: '',
  city: '',
  area: '',
  contactPhone: '',
  latitude: '',
  longitude: '',
  facilities: [],
};

const INITIAL_SLOT_FORM = {
  code: '',
  zone: 'A',
  floor: '0',
  vehicleType: 'car',
  priceRupees: '50',
  distanceFromEntry: '15',
  features: [],
  serviceStatus: 'enabled',
};

function validateAdminLocationForm(form) {
  const errors = {};
  if (!String(form.name || '').trim()) {
    errors.name = 'Location name is required.';
  }
  if (String(form.contactPhone || '').trim()) {
    const phoneRes = validatePhone(form.contactPhone);
    if (!phoneRes.valid) errors.contactPhone = phoneRes.error;
  }
  const coordRes = validateCoordinates(form.latitude, form.longitude);
  if (!coordRes.valid) {
    errors.coordinates = coordRes.error;
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

function validateAdminSlotForm(form) {
  const errors = {};
  if (!String(form.code || '').trim()) {
    errors.code = 'Slot code is required.';
  }
  const typeRes = validateVehicleType(form.vehicleType);
  if (!typeRes.valid) {
    errors.vehicleType = typeRes.error;
  }
  const priceStr = String(form.priceRupees ?? '').trim();
  if (!priceStr) {
    errors.priceRupees = 'Price per hour is required.';
  } else {
    const paiseRes = convertRupeesToPaise(priceStr);
    if (!paiseRes.valid) {
      errors.priceRupees = paiseRes.error;
    }
  }
  if (String(form.floor ?? '').trim() !== '') {
    const floorNum = Number(form.floor);
    if (!Number.isInteger(floorNum)) {
      errors.floor = 'Floor must be a whole integer.';
    }
  }
  if (String(form.distanceFromEntry ?? '').trim() !== '') {
    const dist = Number(form.distanceFromEntry);
    if (!Number.isFinite(dist) || dist < 0) {
      errors.distanceFromEntry = 'Distance from entry must be 0 or greater.';
    }
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

function AdminPage({ fetchAdminData }) {
  const navigate = useNavigate();
  const { isAuthenticated, isAdmin, forbidden, authLoading, logout } = useAuth();
  const { showToast } = useToast();

  const shouldUseLiveApi = !fetchAdminData;
  const isAuthorizedAdmin = !shouldUseLiveApi || (isAuthenticated && isAdmin && !forbidden);

  const [activeTab, setActiveTab] = useState('overview');
  const [selectedLocationId, setSelectedLocationId] = useState('');
  const [locationStatusFilter, setLocationStatusFilter] = useState('');
  const [locationPage, setLocationPage] = useState(1);
  const [bookingLocationFilter, setBookingLocationFilter] = useState('');
  const [bookingStatusFilter, setBookingStatusFilter] = useState('');
  const [bookingPage, setBookingPage] = useState(1);

  const [summary, setSummary] = useState(INITIAL_SUMMARY);
  const [locations, setLocations] = useState([]);
  const [allLocations, setAllLocations] = useState([]);
  const [locationsTotal, setLocationsTotal] = useState(0);
  const [slots, setSlots] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [bookingsTotal, setBookingsTotal] = useState(0);

  const [isTabLoading, setIsTabLoading] = useState(false);
  const [tabError, setTabError] = useState('');
  const [accessDeniedError, setAccessDeniedError] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);
  const [editingLocation, setEditingLocation] = useState(null);
  const [locationForm, setLocationForm] = useState(INITIAL_LOCATION_FORM);
  const [locationErrors, setLocationErrors] = useState({});
  const [locationModalError, setLocationModalError] = useState('');
  const [isSavingLocation, setIsSavingLocation] = useState(false);

  const [isSlotModalOpen, setIsSlotModalOpen] = useState(false);
  const [editingSlot, setEditingSlot] = useState(null);
  const [slotForm, setSlotForm] = useState(INITIAL_SLOT_FORM);
  const [slotErrors, setSlotErrors] = useState({});
  const [slotModalError, setSlotModalError] = useState('');
  const [isSavingSlot, setIsSavingSlot] = useState(false);

  const [confirmAction, setConfirmAction] = useState(null);
  const [isConfirmLoading, setIsConfirmLoading] = useState(false);
  const [confirmError, setConfirmError] = useState('');

  const requestSeqRef = useRef(0);

  useEffect(() => {
    if (shouldUseLiveApi && !authLoading && !isAuthenticated) {
      navigate('/login?returnUrl=%2Fadmin', { replace: true });
    }
  }, [shouldUseLiveApi, authLoading, isAuthenticated, navigate]);

  const handleAuthOrForbiddenError = useCallback(
    (err) => {
      if (err?.status === 401) {
        logout();
        navigate('/login?returnUrl=%2Fadmin', { replace: true });
        return true;
      }
      if (err?.status === 403) {
        setAccessDeniedError(true);
        return true;
      }
      return false;
    },
    [logout, navigate]
  );

  const loadDirectoryChoices = useCallback(
    async (signal) => {
      if (!shouldUseLiveApi || !isAuthorizedAdmin) return;
      try {
        const res = await adminService.adminListLocations(
          { page: 1, limit: 100 },
          { signal }
        );
        if (!signal?.aborted && Array.isArray(res?.locations)) {
          setAllLocations(res.locations);
        }
      } catch (err) {
        if (err?.name === 'AbortError' || err?.code === 'ERR_CANCELED') return;
        handleAuthOrForbiddenError(err);
      }
    },
    [shouldUseLiveApi, isAuthorizedAdmin, handleAuthOrForbiddenError]
  );

  const loadActiveTabData = useCallback(
    async (signal) => {
      if (shouldUseLiveApi && (authLoading || !isAuthorizedAdmin)) return;
      const seq = ++requestSeqRef.current;

      setIsTabLoading(true);
      setTabError('');

      try {
        if (fetchAdminData) {
          const res = await fetchAdminData(
            {
              activeTab,
              locationStatus: locationStatusFilter,
              locationId: selectedLocationId,
              bookingStatus: bookingStatusFilter,
              bookingLocation: bookingLocationFilter,
            },
            { signal }
          );
          if (seq !== requestSeqRef.current || signal?.aborted) return;
          if (res?.summary) setSummary(res.summary);
          if (Array.isArray(res?.locations)) {
            setLocations(res.locations);
            setAllLocations(res.locations);
            setLocationsTotal(res.locations.length);
          }
          if (Array.isArray(res?.slots)) setSlots(res.slots);
          if (Array.isArray(res?.bookings)) {
            setBookings(res.bookings);
            setBookingsTotal(res.bookings.length);
          }
          return;
        }

        if (activeTab === 'overview') {
          const [sumRes] = await Promise.all([
            adminService.getAdminSummary({ signal }),
            loadDirectoryChoices(signal),
          ]);
          if (seq !== requestSeqRef.current || signal?.aborted) return;
          if (sumRes?.summary) setSummary(sumRes.summary);
        } else if (activeTab === 'locations') {
          const locRes = await adminService.adminListLocations(
            {
              status: locationStatusFilter,
              page: locationPage,
              limit: LOCATIONS_PAGE_SIZE,
            },
            { signal }
          );
          if (seq !== requestSeqRef.current || signal?.aborted) return;
          const rows = Array.isArray(locRes?.locations) ? locRes.locations : [];
          setLocations(rows);
          setLocationsTotal(
            typeof locRes?.total === 'number' ? locRes.total : rows.length
          );
          if (!locationStatusFilter && locationPage === 1) {
            setAllLocations(rows);
          } else {
            loadDirectoryChoices(signal);
          }
        } else if (activeTab === 'slots') {
          await loadDirectoryChoices(signal);
          if (selectedLocationId) {
            const slotRes = await adminService.adminListSlots(
              selectedLocationId,
              { signal }
            );
            if (seq !== requestSeqRef.current || signal?.aborted) return;
            setSlots(Array.isArray(slotRes?.slots) ? slotRes.slots : []);
          } else {
            setSlots([]);
          }
        } else if (activeTab === 'bookings') {
          const [bookRes] = await Promise.all([
            adminService.adminListBookings(
              {
                location: bookingLocationFilter,
                status: bookingStatusFilter,
                page: bookingPage,
                limit: BOOKINGS_PAGE_SIZE,
              },
              { signal }
            ),
            loadDirectoryChoices(signal),
          ]);
          if (seq !== requestSeqRef.current || signal?.aborted) return;
          const rows = Array.isArray(bookRes?.bookings) ? bookRes.bookings : [];
          setBookings(rows);
          setBookingsTotal(
            typeof bookRes?.total === 'number' ? bookRes.total : rows.length
          );
        }
      } catch (err) {
        if (
          seq !== requestSeqRef.current ||
          signal?.aborted ||
          err?.name === 'AbortError' ||
          err?.code === 'ERR_CANCELED'
        ) {
          return;
        }
        if (handleAuthOrForbiddenError(err)) return;
        setTabError(err?.message || 'Unable to load admin console data.');
      } finally {
        if (seq === requestSeqRef.current && !signal?.aborted) {
          setIsTabLoading(false);
        }
      }
    },
    [
      shouldUseLiveApi,
      authLoading,
      isAuthorizedAdmin,
      fetchAdminData,
      activeTab,
      locationStatusFilter,
      locationPage,
      selectedLocationId,
      bookingLocationFilter,
      bookingStatusFilter,
      bookingPage,
      loadDirectoryChoices,
      handleAuthOrForbiddenError,
    ]
  );

  useEffect(() => {
    if (shouldUseLiveApi && (authLoading || !isAuthorizedAdmin)) return undefined;

    const controller = new AbortController();
    const runLoad = async () => {
      await loadActiveTabData(controller.signal);
    };
    runLoad();

    return () => {
      controller.abort();
    };
  }, [shouldUseLiveApi, authLoading, isAuthorizedAdmin, reloadTick, loadActiveTabData]);

  const locationOptions = allLocations.length > 0 ? allLocations : locations;
  const selectedLocationObj =
    locationOptions.find((loc) => loc.id === selectedLocationId) || null;
  const isSelectedLocationArchived = selectedLocationObj?.status === 'archived';

  const locationsTotalPages = Math.max(
    1,
    Math.ceil(locationsTotal / LOCATIONS_PAGE_SIZE)
  );
  const bookingsTotalPages = Math.max(
    1,
    Math.ceil(bookingsTotal / BOOKINGS_PAGE_SIZE)
  );

  const openAddLocation = () => {
    setEditingLocation(null);
    setLocationForm(INITIAL_LOCATION_FORM);
    setLocationErrors({});
    setLocationModalError('');
    setIsLocationModalOpen(true);
  };

  const openEditLocation = (loc) => {
    setEditingLocation(loc);
    setLocationForm({
      name: loc.name || '',
      category: loc.category || 'mall',
      address: loc.address || '',
      city: loc.city || '',
      area: loc.area || '',
      contactPhone: loc.contactPhone || '',
      latitude: loc.latitude ?? '',
      longitude: loc.longitude ?? '',
      facilities: Array.isArray(loc.facilities) ? loc.facilities : [],
    });
    setLocationErrors({});
    setLocationModalError('');
    setIsLocationModalOpen(true);
  };

  const openAddSlot = () => {
    setEditingSlot(null);
    setSlotForm(INITIAL_SLOT_FORM);
    setSlotErrors({});
    setSlotModalError('');
    setIsSlotModalOpen(true);
  };

  const openEditSlot = (slot) => {
    setEditingSlot(slot);
    setSlotForm({
      code: slot.code || '',
      zone: slot.zone || 'A',
      floor: String(slot.floor ?? 0),
      vehicleType: slot.vehicleType || 'car',
      priceRupees: String(((slot.pricePerHourPaise || 0) / 100).toFixed(2)),
      distanceFromEntry: String(slot.distanceFromEntry ?? 0),
      features: Array.isArray(slot.features) ? slot.features : [],
      serviceStatus: slot.serviceStatus || 'enabled',
    });
    setSlotErrors({});
    setSlotModalError('');
    setIsSlotModalOpen(true);
  };

  const toggleFacility = (value) => {
    setLocationForm((prev) => ({
      ...prev,
      facilities: prev.facilities.includes(value)
        ? prev.facilities.filter((f) => f !== value)
        : [...prev.facilities, value],
    }));
  };

  const toggleSlotFeature = (value) => {
    setSlotForm((prev) => ({
      ...prev,
      features: prev.features.includes(value)
        ? prev.features.filter((f) => f !== value)
        : [...prev.features, value],
    }));
  };

  const handleLocationSubmit = async (event) => {
    event.preventDefault();
    if (isSavingLocation) return;
    setLocationModalError('');

    const validation = validateAdminLocationForm(locationForm);
    if (!validation.valid) {
      setLocationErrors(validation.errors);
      return;
    }

    const mergedFacilities = editingLocation
      ? mergePreservedItems(
          editingLocation.facilities,
          locationForm.facilities.filter((f) =>
            KNOWN_FACILITY_VALUES.has(String(f).trim().toLowerCase())
          ),
          KNOWN_FACILITY_VALUES
        )
      : locationForm.facilities;

    const payload = buildLocationPayload({
      ...locationForm,
      facilities: mergedFacilities,
    });

    setIsSavingLocation(true);
    try {
      if (editingLocation) {
        await adminService.adminUpdateLocation(editingLocation.id, payload);
        showToast(`Location "${payload.name}" updated.`, 'success');
      } else {
        await adminService.adminCreateLocation(payload);
        showToast(`Draft location "${payload.name}" created.`, 'success');
      }
      setLocationErrors({});
      setIsLocationModalOpen(false);
      setEditingLocation(null);
      setReloadTick((prev) => prev + 1);
    } catch (err) {
      if (handleAuthOrForbiddenError(err)) return;
      setLocationModalError(err?.message || 'Unable to save parking location.');
    } finally {
      setIsSavingLocation(false);
    }
  };

  const handleSlotSubmit = async (event) => {
    event.preventDefault();
    if (isSavingSlot) return;
    setSlotModalError('');

    if (!selectedLocationId) {
      setSlotModalError('Select a parking location before saving a slot.');
      return;
    }

    const validation = validateAdminSlotForm(slotForm);
    if (!validation.valid) {
      setSlotErrors(validation.errors);
      return;
    }

    const { paise } = convertRupeesToPaise(slotForm.priceRupees);
    const mergedFeatures = editingSlot
      ? mergePreservedItems(
          editingSlot.features,
          slotForm.features.filter((f) =>
            KNOWN_SLOT_FEATURE_VALUES.has(String(f).trim().toLowerCase())
          ),
          KNOWN_SLOT_FEATURE_VALUES
        )
      : slotForm.features;

    const payload = buildSlotPayload({
      ...slotForm,
      pricePerHourPaise: paise,
      features: mergedFeatures,
    });

    setIsSavingSlot(true);
    try {
      if (editingSlot) {
        const updateBody =
          slotForm.serviceStatus && slotForm.serviceStatus !== editingSlot.serviceStatus
            ? { ...payload, serviceStatus: slotForm.serviceStatus }
            : payload;
        await adminService.adminUpdateSlot(
          selectedLocationId,
          editingSlot.id,
          updateBody
        );
        showToast(`Slot ${payload.code} updated.`, 'success');
      } else {
        await adminService.adminCreateSlot(selectedLocationId, payload);
        showToast(`Slot ${payload.code} added.`, 'success');
      }
      setSlotErrors({});
      setIsSlotModalOpen(false);
      setEditingSlot(null);
      setReloadTick((prev) => prev + 1);
    } catch (err) {
      if (handleAuthOrForbiddenError(err)) return;
      setSlotModalError(err?.message || 'Unable to save slot.');
    } finally {
      setIsSavingSlot(false);
    }
  };

  const handleConfirmLifecycleAction = async () => {
    if (!confirmAction || isConfirmLoading) return;
    setConfirmError('');
    setIsConfirmLoading(true);

    try {
      const { type, target } = confirmAction;
      if (type === 'publish-location' || type === 'reopen-location') {
        await adminService.adminUpdateLocation(target.id, { status: 'active' });
        showToast(`Location "${target.name}" is now active.`, 'success');
      } else if (type === 'close-location') {
        await adminService.adminUpdateLocation(target.id, { status: 'closed' });
        showToast(`Location "${target.name}" temporarily closed.`, 'info');
      } else if (type === 'archive-location') {
        await adminService.adminUpdateLocation(target.id, { status: 'archived' });
        showToast(`Location "${target.name}" archived.`, 'info');
      } else if (type === 'toggle-slot-maintenance') {
        const nextStatus =
          target.serviceStatus === 'maintenance' ? 'enabled' : 'maintenance';
        await adminService.adminUpdateSlot(selectedLocationId, target.id, {
          serviceStatus: nextStatus,
        });
        showToast(
          `Slot ${target.code} marked ${nextStatus}.`,
          nextStatus === 'enabled' ? 'success' : 'info'
        );
      } else if (type === 'archive-slot') {
        await adminService.adminUpdateSlot(selectedLocationId, target.id, {
          serviceStatus: 'archived',
        });
        showToast(`Slot ${target.code} archived.`, 'info');
      }

      setConfirmAction(null);
      setReloadTick((prev) => prev + 1);
    } catch (err) {
      if (handleAuthOrForbiddenError(err)) return;
      setConfirmError(err?.message || 'Operation could not be completed.');
    } finally {
      setIsConfirmLoading(false);
    }
  };

  const preservedCustomFacilities = editingLocation
    ? (editingLocation.facilities || []).filter(
        (item) =>
          typeof item === 'string' &&
          item.trim() &&
          !KNOWN_FACILITY_VALUES.has(item.trim().toLowerCase())
      )
    : [];

  const preservedCustomFeatures = editingSlot
    ? (editingSlot.features || []).filter(
        (item) =>
          typeof item === 'string' &&
          item.trim() &&
          !KNOWN_SLOT_FEATURE_VALUES.has(item.trim().toLowerCase())
      )
    : [];

  if (shouldUseLiveApi && authLoading) {
    return (
      <div className="page-container px-4 py-6 sm:px-6 lg:py-8">
        <LoadingSpinner message="Verifying administrator credentials..." />
      </div>
    );
  }

  if (shouldUseLiveApi && isAuthenticated && (!isAdmin || forbidden || accessDeniedError)) {
    return (
      <div className="page-container px-4 py-6 sm:px-6 lg:py-8">
        <ErrorState
          title="Administrator Access Required"
          message="Your account does not have administrator privileges to manage locations, slots, or bookings."
          retryLabel="Return to Dashboard"
          onRetry={() => navigate('/dashboard')}
        />
      </div>
    );
  }

  return (
    <>
      <div className="page-container px-4 py-6 sm:px-6 lg:py-8">
        <header className="page-header">
          <div className="section-header">
            <div>
              <h1 className="page-title">Admin Management Console</h1>
              <p className="page-subtitle">
                Manage parking locations, separate slot inventories, and monitor
                booking operations.
              </p>
            </div>
            <StatusBadge status="active" label="Admin Console" />
          </div>

          <nav className="tabs-row" aria-label="Admin console navigation" role="tablist">
            {ADMIN_TABS.map((tab) => {
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  className={isSelected ? 'tab-btn tab-btn--active' : 'tab-btn'}
                  onClick={() => {
                    setTabError('');
                    setActiveTab(tab.id);
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </header>

        {tabError && (
          <ErrorState
            title="Unable to Load Admin Data"
            message={tabError}
            retryLabel="Retry"
            onRetry={() => setReloadTick((prev) => prev + 1)}
          />
        )}

        {activeTab === 'overview' && !tabError && (
          <section
            className="section-block"
            role="tabpanel"
            aria-label="System Metrics Summary"
          >
            <div className="section-header">
              <h2>System Metrics Summary</h2>
              <p className="freshness-notice">
                Aggregated entity counts from verified system records. Zero financial
                metrics are computed.
              </p>
            </div>

            {isTabLoading ? (
              <LoadingSpinner message="Loading system summary..." />
            ) : (
              <>
                <div className="statistics-grid grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <article className="stat-card flex min-w-0 flex-col items-center justify-center p-5 sm:p-6">
                    <h3>{summary.locations.total}</h3>
                    <p>Parking Locations</p>
                    <span className="field-help mt-1">
                      {summary.locations.active} active · {summary.locations.draft}{' '}
                      draft · {summary.locations.closed} closed
                    </span>
                  </article>
                  <article className="stat-card flex min-w-0 flex-col items-center justify-center p-5 sm:p-6">
                    <h3>{summary.slots.total}</h3>
                    <p>Parking Slots</p>
                    <span className="field-help mt-1">
                      {summary.slots.enabled} enabled · {summary.slots.maintenance}{' '}
                      maintenance
                    </span>
                  </article>
                  <article className="stat-card flex min-w-0 flex-col items-center justify-center p-5 sm:p-6">
                    <h3>{summary.bookings.total}</h3>
                    <p>Customer Bookings</p>
                    <span className="field-help mt-1">
                      {summary.bookings.active} active · {summary.bookings.completed}{' '}
                      completed
                    </span>
                  </article>
                  <article className="stat-card flex min-w-0 flex-col items-center justify-center p-5 sm:p-6">
                    <h3>{summary.users.total}</h3>
                    <p>Registered Users</p>
                    <span className="field-help mt-1">Verified accounts</span>
                  </article>
                </div>

                <div className="cta-actions flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => {
                      setActiveTab('locations');
                      openAddLocation();
                    }}
                  >
                    Add New Location
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={() => setActiveTab('slots')}
                  >
                    Manage Slot Inventory
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={() => setActiveTab('bookings')}
                  >
                    Review Bookings
                  </button>
                </div>
              </>
            )}
          </section>
        )}

        {activeTab === 'locations' && !tabError && (
          <section
            className="section-block"
            role="tabpanel"
            aria-label="Parking Locations"
          >
            <div className="section-header">
              <h2>Parking Locations</h2>
              <div className="card-actions flex w-full flex-wrap items-center gap-2 sm:w-auto">
                <label htmlFor="filter-location-status" className="sr-only">
                  Lifecycle Status
                </label>
                <select
                  id="filter-location-status"
                  className="inline-select w-full sm:w-auto"
                  value={locationStatusFilter}
                  onChange={(event) => {
                    setLocationStatusFilter(event.target.value);
                    setLocationPage(1);
                  }}
                >
                  <option value="">All Statuses</option>
                  <option value="draft">Draft</option>
                  <option value="active">Active</option>
                  <option value="closed">Closed</option>
                  <option value="archived">Archived</option>
                </select>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={openAddLocation}
                >
                  Add Location
                </button>
              </div>
            </div>

            {isTabLoading ? (
              <LoadingSpinner message="Loading parking locations..." />
            ) : locations.length === 0 ? (
              <EmptyState
                title="No locations found"
                message="No parking locations match the current status filter."
                actionLabel="Add Location"
                onAction={openAddLocation}
              />
            ) : (
              <>
                <div className="table-card">
                  <AdminLocationsTable
                    locations={locations}
                    onEdit={openEditLocation}
                    onManageSlots={(loc) => {
                      setSelectedLocationId(loc.id);
                      setActiveTab('slots');
                    }}
                    onPublish={(loc) => {
                      setConfirmError('');
                      setConfirmAction({
                        type: 'publish-location',
                        target: loc,
                        title: 'Publish Location',
                        message: `Publish "${loc.name}" so drivers can discover and book slots?`,
                      });
                    }}
                    onCloseLocation={(loc) => {
                      setConfirmError('');
                      setConfirmAction({
                        type: 'close-location',
                        target: loc,
                        title: 'Close Location',
                        message: `Temporarily close "${loc.name}"? New bookings will be disabled.`,
                      });
                    }}
                    onReopen={(loc) => {
                      setConfirmError('');
                      setConfirmAction({
                        type: 'reopen-location',
                        target: loc,
                        title: 'Reopen Location',
                        message: `Reopen "${loc.name}" for driver bookings?`,
                      });
                    }}
                    onArchive={(loc) => {
                      setConfirmError('');
                      setConfirmAction({
                        type: 'archive-location',
                        target: loc,
                        title: 'Archive Location',
                        message: `Archive "${loc.name}" permanently?`,
                        warningText:
                          'Archived locations are immutable and require 0 active bookings.',
                        variant: 'danger',
                      });
                    }}
                  />
                </div>
                <Pagination
                  page={locationPage}
                  totalPages={locationsTotalPages}
                  ariaLabel="Admin locations pagination"
                  onPageChange={setLocationPage}
                />
              </>
            )}
          </section>
        )}

        {activeTab === 'slots' && !tabError && (
          <section className="section-block" role="tabpanel" aria-label="Slot Inventory">
            <div className="section-header">
              <h2>Slot Inventory</h2>
              <div className="card-actions flex w-full flex-wrap items-center gap-2 sm:w-auto">
                <label htmlFor="select-slot-location" className="sr-only">
                  Switch Location
                </label>
                <select
                  id="select-slot-location"
                  className="inline-select w-full sm:w-auto"
                  value={selectedLocationId}
                  onChange={(event) => setSelectedLocationId(event.target.value)}
                >
                  <option value="">-- Choose Location --</option>
                  {locationOptions.map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      {loc.name} ({loc.status})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={!selectedLocationId || isSelectedLocationArchived}
                  onClick={openAddSlot}
                >
                  Add Slot
                </button>
              </div>
            </div>

            {!selectedLocationId ? (
              <EmptyState
                title="No Location Selected"
                message="Choose a parking location above to view, add, edit, or toggle slots."
              />
            ) : isTabLoading ? (
              <LoadingSpinner message="Loading slot inventory..." />
            ) : slots.length === 0 ? (
              <EmptyState
                title="No slots configured"
                message="This location has no slots yet."
                actionLabel={!isSelectedLocationArchived ? 'Add Slot' : undefined}
                onAction={!isSelectedLocationArchived ? openAddSlot : undefined}
              />
            ) : (
              <div className="table-card">
                <AdminSlotsTable
                  slots={slots}
                  onEdit={openEditSlot}
                  onToggleMaintenance={(slot) => {
                    setConfirmError('');
                    setConfirmAction({
                      type: 'toggle-slot-maintenance',
                      target: slot,
                      title:
                        slot.serviceStatus === 'maintenance'
                          ? 'Enable Slot'
                          : 'Set Slot to Maintenance',
                      message:
                        slot.serviceStatus === 'maintenance'
                          ? `Re-enable slot ${slot.code}?`
                          : `Place slot ${slot.code} into maintenance?`,
                    });
                  }}
                  onArchive={(slot) => {
                    setConfirmError('');
                    setConfirmAction({
                      type: 'archive-slot',
                      target: slot,
                      title: 'Archive Slot',
                      message: `Permanently archive slot ${slot.code}?`,
                      warningText: 'Archived slots cannot be re-enabled.',
                      variant: 'danger',
                    });
                  }}
                />
              </div>
            )}
          </section>
        )}

        {activeTab === 'bookings' && !tabError && (
          <section
            className="section-block"
            role="tabpanel"
            aria-label="Bookings Oversight"
          >
            <div className="section-header">
              <h2>Customer Bookings</h2>
              <div className="card-actions flex w-full flex-wrap items-center gap-2 sm:w-auto">
                <label htmlFor="filter-booking-location" className="sr-only">
                  Filter by Location
                </label>
                <select
                  id="filter-booking-location"
                  className="inline-select w-full sm:w-auto"
                  value={bookingLocationFilter}
                  onChange={(event) => {
                    setBookingLocationFilter(event.target.value);
                    setBookingPage(1);
                  }}
                >
                  <option value="">All Locations</option>
                  {locationOptions.map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      {loc.name}
                    </option>
                  ))}
                </select>

                <label htmlFor="filter-booking-status" className="sr-only">
                  Booking Status
                </label>
                <select
                  id="filter-booking-status"
                  className="inline-select w-full sm:w-auto"
                  value={bookingStatusFilter}
                  onChange={(event) => {
                    setBookingStatusFilter(event.target.value);
                    setBookingPage(1);
                  }}
                >
                  <option value="">All Statuses</option>
                  <option value="active">Active</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>
            </div>

            {isTabLoading ? (
              <LoadingSpinner message="Loading customer bookings..." />
            ) : bookings.length === 0 ? (
              <EmptyState
                title="No bookings found"
                message="No customer bookings match the selected filters."
              />
            ) : (
              <>
                <div className="table-card">
                  <div className="table-responsive w-full overflow-x-auto">
                    <table
                      className="admin-table min-w-[760px]"
                      aria-label="Customer bookings oversight"
                    >
                      <thead>
                        <tr>
                          <th scope="col">Booking Ref</th>
                          <th scope="col">Customer</th>
                          <th scope="col">Location &amp; Slot</th>
                          <th scope="col">Vehicle</th>
                          <th scope="col">Schedule</th>
                          <th scope="col">Status</th>
                          <th scope="col">Total (₹)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {bookings.map((booking) => (
                          <tr key={booking.id}>
                            <td>{String(booking.id).slice(-6)}</td>
                            <td>
                              {booking.user?.name || booking.user?.email || '—'}
                            </td>
                            <td>
                              {booking.locationName || '—'} ({booking.slotCode || '—'})
                            </td>
                            <td>
                              {getVehicleTypeLabel(booking.vehicle?.type || 'car')} ·{' '}
                              {booking.vehicle?.registrationNumber || '—'}
                            </td>
                            <td>{formatDateTime(booking.startTime)}</td>
                            <td>
                              <StatusBadge status={booking.status} />
                            </td>
                            <td>{formatPaiseToRupees(booking.totalPaise)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
                <Pagination
                  page={bookingPage}
                  totalPages={bookingsTotalPages}
                  ariaLabel="Admin bookings pagination"
                  onPageChange={setBookingPage}
                />
              </>
            )}
          </section>
        )}
      </div>

      <Modal
        isOpen={isLocationModalOpen}
        title={editingLocation ? 'Edit Parking Location' : 'Add Parking Location'}
        size="lg"
        errorMessage={locationModalError || locationErrors.coordinates || ''}
        closeDisabled={isSavingLocation}
        onClose={() => {
          if (!isSavingLocation) setIsLocationModalOpen(false);
        }}
        footer={
          <>
            <button
              type="button"
              className="btn btn-outline"
              disabled={isSavingLocation}
              onClick={() => setIsLocationModalOpen(false)}
            >
              Cancel
            </button>
            <button
              type="submit"
              form="admin-location-form"
              className="btn btn-primary"
              disabled={isSavingLocation}
            >
              {isSavingLocation ? 'Saving...' : 'Save Location'}
            </button>
          </>
        }
      >
        <form
          id="admin-location-form"
          className="stack-form"
          onSubmit={handleLocationSubmit}
          noValidate
        >
          <div className="form-row flex flex-col gap-3 sm:flex-row">
            <div className="form-group min-w-0 sm:flex-2">
              <label htmlFor="loc-name">Location Name *</label>
              <input
                id="loc-name"
                type="text"
                placeholder="e.g. Metro Mall Parking"
                required
                disabled={isSavingLocation}
                value={locationForm.name}
                aria-invalid={Boolean(locationErrors.name)}
                aria-describedby={locationErrors.name ? 'loc-name-error' : undefined}
                onChange={(event) => {
                  const val = event.target.value;
                  setLocationForm((prev) => ({ ...prev, name: val }));
                  setLocationModalError('');
                  if (locationErrors.name) {
                    setLocationErrors((prev) => ({
                      ...prev,
                      name: val.trim() ? '' : 'Location name is required.',
                    }));
                  }
                }}
                onBlur={() =>
                  setLocationErrors((prev) => ({
                    ...prev,
                    name: locationForm.name.trim()
                      ? ''
                      : 'Location name is required.',
                  }))
                }
              />
              {locationErrors.name && (
                <p id="loc-name-error" className="form-error" role="alert">
                  {locationErrors.name}
                </p>
              )}
            </div>

            <div className="form-group min-w-0 sm:flex-1">
              <label htmlFor="loc-category">Category</label>
              <select
                id="loc-category"
                disabled={isSavingLocation}
                value={locationForm.category}
                onChange={(event) =>
                  setLocationForm((prev) => ({
                    ...prev,
                    category: event.target.value,
                  }))
                }
              >
                <option value="mall">Mall / Retail</option>
                <option value="hospital">Hospital</option>
                <option value="office">Office / Commercial</option>
                <option value="other">Other</option>
              </select>
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="loc-address">Full Street Address</label>
            <input
              id="loc-address"
              type="text"
              placeholder="e.g. 104 MG Road, Sector 14"
              disabled={isSavingLocation}
              value={locationForm.address}
              onChange={(event) =>
                setLocationForm((prev) => ({ ...prev, address: event.target.value }))
              }
            />
          </div>

          <div className="form-row flex flex-col gap-3 sm:flex-row">
            <div className="form-group min-w-0 sm:flex-1">
              <label htmlFor="loc-city">City</label>
              <input
                id="loc-city"
                type="text"
                placeholder="e.g. Mumbai"
                disabled={isSavingLocation}
                value={locationForm.city}
                onChange={(event) =>
                  setLocationForm((prev) => ({ ...prev, city: event.target.value }))
                }
              />
            </div>
            <div className="form-group min-w-0 sm:flex-1">
              <label htmlFor="loc-area">Area / Locality</label>
              <input
                id="loc-area"
                type="text"
                placeholder="e.g. Bandra West"
                disabled={isSavingLocation}
                value={locationForm.area}
                onChange={(event) =>
                  setLocationForm((prev) => ({ ...prev, area: event.target.value }))
                }
              />
            </div>
            <div className="form-group min-w-0 sm:flex-1">
              <label htmlFor="loc-phone">Contact Phone</label>
              <input
                id="loc-phone"
                type="tel"
                placeholder="e.g. 9876543210"
                disabled={isSavingLocation}
                value={locationForm.contactPhone}
                aria-invalid={Boolean(locationErrors.contactPhone)}
                aria-describedby={
                  locationErrors.contactPhone ? 'loc-phone-error' : undefined
                }
                onChange={(event) =>
                  setLocationForm((prev) => ({
                    ...prev,
                    contactPhone: event.target.value,
                  }))
                }
                onBlur={() => {
                  const val = locationForm.contactPhone.trim();
                  setLocationErrors((prev) => ({
                    ...prev,
                    contactPhone:
                      val && !validatePhone(val).valid
                        ? validatePhone(val).error
                        : '',
                  }));
                }}
              />
              {locationErrors.contactPhone && (
                <p id="loc-phone-error" className="form-error" role="alert">
                  {locationErrors.contactPhone}
                </p>
              )}
            </div>
          </div>

          <div className="form-group">
            <label>Supported Facilities</label>
            <div className="facilities-checkbox-grid">
              {KNOWN_FACILITY_OPTIONS.map((opt) => (
                <label key={opt.value} className="facility-checkbox-label">
                  <input
                    type="checkbox"
                    disabled={isSavingLocation}
                    checked={locationForm.facilities.some(
                      (item) =>
                        String(item).trim().toLowerCase() === opt.value
                    )}
                    onChange={() => toggleFacility(opt.value)}
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>
            {preservedCustomFacilities.length > 0 && (
              <p className="field-help">
                Custom facility tags preserved on save:{' '}
                {preservedCustomFacilities.join(', ')}
              </p>
            )}
          </div>

          <div className="form-group">
            <div className="map-picker-header">
              <div>
                <label>Geographic Location Coordinates</label>
                <p className="field-help">
                  Click the map or drag the pin to set latitude and longitude.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-outline btn-xs"
                disabled={isSavingLocation}
                onClick={() => {
                  setLocationForm((prev) => ({
                    ...prev,
                    latitude: '',
                    longitude: '',
                  }));
                  setLocationErrors((prev) => ({ ...prev, coordinates: '' }));
                }}
              >
                Clear Pin
              </button>
            </div>

            <AdminPinPickerMap
              latitude={locationForm.latitude}
              longitude={locationForm.longitude}
              onSelectCoordinates={(lat, lng) => {
                setLocationForm((prev) => ({
                  ...prev,
                  latitude: String(lat),
                  longitude: String(lng),
                }));
                setLocationErrors((prev) => ({ ...prev, coordinates: '' }));
              }}
            />
          </div>

          <div className="form-row flex flex-col gap-3 sm:flex-row">
            <div className="form-group min-w-0 sm:flex-1">
              <label htmlFor="loc-latitude">Latitude (-90 to 90)</label>
              <input
                id="loc-latitude"
                type="number"
                step="any"
                min="-90"
                max="90"
                placeholder="e.g. 19.0760"
                disabled={isSavingLocation}
                value={locationForm.latitude}
                aria-invalid={Boolean(locationErrors.coordinates)}
                aria-describedby={
                  locationErrors.coordinates ? 'loc-coords-error' : undefined
                }
                onChange={(event) =>
                  setLocationForm((prev) => ({
                    ...prev,
                    latitude: event.target.value,
                  }))
                }
                onBlur={() => {
                  const res = validateCoordinates(
                    locationForm.latitude,
                    locationForm.longitude
                  );
                  setLocationErrors((prev) => ({
                    ...prev,
                    coordinates: res.valid ? '' : res.error,
                  }));
                }}
              />
            </div>

            <div className="form-group min-w-0 sm:flex-1">
              <label htmlFor="loc-longitude">Longitude (-180 to 180)</label>
              <input
                id="loc-longitude"
                type="number"
                step="any"
                min="-180"
                max="180"
                placeholder="e.g. 72.8777"
                disabled={isSavingLocation}
                value={locationForm.longitude}
                aria-invalid={Boolean(locationErrors.coordinates)}
                aria-describedby={
                  locationErrors.coordinates ? 'loc-coords-error' : undefined
                }
                onChange={(event) =>
                  setLocationForm((prev) => ({
                    ...prev,
                    longitude: event.target.value,
                  }))
                }
                onBlur={() => {
                  const res = validateCoordinates(
                    locationForm.latitude,
                    locationForm.longitude
                  );
                  setLocationErrors((prev) => ({
                    ...prev,
                    coordinates: res.valid ? '' : res.error,
                  }));
                }}
              />
            </div>
          </div>

          {locationErrors.coordinates && (
            <p id="loc-coords-error" className="form-error" role="alert">
              {locationErrors.coordinates}
            </p>
          )}
        </form>
      </Modal>

      <Modal
        isOpen={isSlotModalOpen}
        title={editingSlot ? 'Edit Parking Slot' : 'Add Parking Slot'}
        size="md"
        errorMessage={slotModalError}
        closeDisabled={isSavingSlot}
        onClose={() => {
          if (!isSavingSlot) setIsSlotModalOpen(false);
        }}
        footer={
          <>
            <button
              type="button"
              className="btn btn-outline"
              disabled={isSavingSlot}
              onClick={() => setIsSlotModalOpen(false)}
            >
              Cancel
            </button>
            <button
              type="submit"
              form="admin-slot-form"
              className="btn btn-primary"
              disabled={isSavingSlot}
            >
              {isSavingSlot ? 'Saving...' : 'Save Slot'}
            </button>
          </>
        }
      >
        <form
          id="admin-slot-form"
          className="stack-form"
          onSubmit={handleSlotSubmit}
          noValidate
        >
          <div className="form-row flex flex-col gap-3 sm:flex-row">
            <div className="form-group min-w-0 sm:flex-1">
              <label htmlFor="slot-code">Slot Code *</label>
              <input
                id="slot-code"
                type="text"
                placeholder="e.g. A-101"
                required
                disabled={isSavingSlot}
                value={slotForm.code}
                aria-invalid={Boolean(slotErrors.code)}
                aria-describedby={slotErrors.code ? 'slot-code-error' : undefined}
                onChange={(event) => {
                  const val = event.target.value;
                  setSlotForm((prev) => ({ ...prev, code: val }));
                  setSlotModalError('');
                  if (slotErrors.code) {
                    setSlotErrors((prev) => ({
                      ...prev,
                      code: val.trim() ? '' : 'Slot code is required.',
                    }));
                  }
                }}
                onBlur={() =>
                  setSlotErrors((prev) => ({
                    ...prev,
                    code: slotForm.code.trim() ? '' : 'Slot code is required.',
                  }))
                }
              />
              {slotErrors.code && (
                <p id="slot-code-error" className="form-error" role="alert">
                  {slotErrors.code}
                </p>
              )}
            </div>

            <div className="form-group min-w-0 sm:flex-1">
              <label htmlFor="slot-zone">Zone</label>
              <input
                id="slot-zone"
                type="text"
                placeholder="e.g. A, B"
                disabled={isSavingSlot}
                value={slotForm.zone}
                onChange={(event) =>
                  setSlotForm((prev) => ({ ...prev, zone: event.target.value }))
                }
              />
            </div>
          </div>

          <div className="form-row flex flex-col gap-3 sm:flex-row">
            <div className="form-group min-w-0 sm:flex-1">
              <label htmlFor="slot-floor">Floor (Integer)</label>
              <input
                id="slot-floor"
                type="number"
                step="1"
                placeholder="e.g. 1, 0, -1"
                disabled={isSavingSlot}
                value={slotForm.floor}
                aria-invalid={Boolean(slotErrors.floor)}
                aria-describedby={slotErrors.floor ? 'slot-floor-error' : undefined}
                onChange={(event) =>
                  setSlotForm((prev) => ({ ...prev, floor: event.target.value }))
                }
                onBlur={() => {
                  const raw = String(slotForm.floor ?? '').trim();
                  setSlotErrors((prev) => ({
                    ...prev,
                    floor:
                      raw !== '' && !Number.isInteger(Number(raw))
                        ? 'Floor must be a whole integer.'
                        : '',
                  }));
                }}
              />
              {slotErrors.floor && (
                <p id="slot-floor-error" className="form-error" role="alert">
                  {slotErrors.floor}
                </p>
              )}
            </div>

            <div className="form-group min-w-0 sm:flex-1">
              <label htmlFor="slot-vehicle-type">Vehicle Type</label>
              <select
                id="slot-vehicle-type"
                disabled={isSavingSlot}
                value={slotForm.vehicleType}
                aria-invalid={Boolean(slotErrors.vehicleType)}
                aria-describedby={
                  slotErrors.vehicleType ? 'slot-type-error' : undefined
                }
                onChange={(event) =>
                  setSlotForm((prev) => ({
                    ...prev,
                    vehicleType: event.target.value,
                  }))
                }
              >
                <option value="car">Car (Standard)</option>
                <option value="bike">Motorcycle / Bike</option>
                <option value="ev">Electric Vehicle (EV)</option>
              </select>
              {slotErrors.vehicleType && (
                <p id="slot-type-error" className="form-error" role="alert">
                  {slotErrors.vehicleType}
                </p>
              )}
            </div>
          </div>

          <div className="form-row flex flex-col gap-3 sm:flex-row">
            <div className="form-group min-w-0 sm:flex-1">
              <label htmlFor="slot-price-rupees">Price / Hour (₹) *</label>
              <input
                id="slot-price-rupees"
                type="text"
                inputMode="decimal"
                placeholder="e.g. 50 or 45.50"
                disabled={isSavingSlot}
                value={slotForm.priceRupees}
                aria-invalid={Boolean(slotErrors.priceRupees)}
                aria-describedby="slot-price-help slot-price-error"
                onChange={(event) => {
                  const val = event.target.value;
                  setSlotForm((prev) => ({ ...prev, priceRupees: val }));
                  if (slotErrors.priceRupees) {
                    const res = convertRupeesToPaise(val);
                    setSlotErrors((prev) => ({
                      ...prev,
                      priceRupees: val.trim()
                        ? res.valid
                          ? ''
                          : res.error
                        : 'Price per hour is required.',
                    }));
                  }
                }}
                onBlur={() => {
                  const val = String(slotForm.priceRupees ?? '').trim();
                  if (!val) {
                    setSlotErrors((prev) => ({
                      ...prev,
                      priceRupees: 'Price per hour is required.',
                    }));
                    return;
                  }
                  const res = convertRupeesToPaise(val);
                  setSlotErrors((prev) => ({
                    ...prev,
                    priceRupees: res.valid ? '' : res.error,
                  }));
                }}
              />
              <small id="slot-price-help" className="field-help">
                Converted accurately to integer pricePerHourPaise on save.
              </small>
              {slotErrors.priceRupees && (
                <p id="slot-price-error" className="form-error" role="alert">
                  {slotErrors.priceRupees}
                </p>
              )}
            </div>

            <div className="form-group min-w-0 sm:flex-1">
              <label htmlFor="slot-distance">Distance from Entry (m)</label>
              <input
                id="slot-distance"
                type="number"
                step="0.1"
                min="0"
                placeholder="e.g. 15.5"
                disabled={isSavingSlot}
                value={slotForm.distanceFromEntry}
                aria-invalid={Boolean(slotErrors.distanceFromEntry)}
                aria-describedby={
                  slotErrors.distanceFromEntry ? 'slot-dist-error' : undefined
                }
                onChange={(event) =>
                  setSlotForm((prev) => ({
                    ...prev,
                    distanceFromEntry: event.target.value,
                  }))
                }
                onBlur={() => {
                  const raw = String(slotForm.distanceFromEntry ?? '').trim();
                  const num = Number(raw);
                  setSlotErrors((prev) => ({
                    ...prev,
                    distanceFromEntry:
                      raw !== '' && (!Number.isFinite(num) || num < 0)
                        ? 'Distance from entry must be 0 or greater.'
                        : '',
                  }));
                }}
              />
              {slotErrors.distanceFromEntry && (
                <p id="slot-dist-error" className="form-error" role="alert">
                  {slotErrors.distanceFromEntry}
                </p>
              )}
            </div>
          </div>

          <div className="form-group">
            <label>Slot Features</label>
            <div className="facilities-checkbox-grid">
              {KNOWN_SLOT_FEATURE_OPTIONS.map((opt) => (
                <label key={opt.value} className="facility-checkbox-label">
                  <input
                    type="checkbox"
                    disabled={isSavingSlot}
                    checked={slotForm.features.some(
                      (item) =>
                        String(item).trim().toLowerCase() === opt.value
                    )}
                    onChange={() => toggleSlotFeature(opt.value)}
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>
            {preservedCustomFeatures.length > 0 && (
              <p className="field-help">
                Custom slot features preserved on save:{' '}
                {preservedCustomFeatures.join(', ')}
              </p>
            )}
          </div>

          {editingSlot && (
            <div className="form-group">
              <label htmlFor="slot-service-status">Operational Status</label>
              <select
                id="slot-service-status"
                disabled={isSavingSlot}
                value={slotForm.serviceStatus}
                onChange={(event) =>
                  setSlotForm((prev) => ({
                    ...prev,
                    serviceStatus: event.target.value,
                  }))
                }
              >
                <option value="enabled">Enabled (Operational)</option>
                <option value="maintenance">
                  Maintenance (Temporarily Unavailable)
                </option>
                <option value="archived">Archived (Decommissioned)</option>
              </select>
            </div>
          )}
        </form>
      </Modal>

      <ConfirmModal
        isOpen={Boolean(confirmAction)}
        title={confirmAction?.title || 'Confirm Action'}
        message={confirmAction?.message || ''}
        warningText={confirmAction?.warningText || ''}
        confirmVariant={confirmAction?.variant || 'primary'}
        isLoading={isConfirmLoading}
        errorMessage={confirmError}
        onConfirm={handleConfirmLifecycleAction}
        onCancel={() => {
          if (!isConfirmLoading) setConfirmAction(null);
        }}
      />
    </>
  );
}

export default AdminPage;
