import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import RecommendationCard from '../components/booking/RecommendationCard';
import SlotCard from '../components/booking/SlotCard';
import EmptyState from '../components/common/EmptyState';
import ErrorState from '../components/common/ErrorState';
import LoadingSpinner from '../components/common/LoadingSpinner';
import StatusBadge from '../components/common/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import bookingService from '../services/bookingService';
import locationService from '../services/locationService';
import vehicleService from '../services/vehicleService';
import {
  calculateEstimatedPaise,
  formatDateTime,
  formatDuration,
  formatPaiseToRupees,
  getVehicleTypeLabel,
} from '../utils/formatters';
import SessionStore from '../utils/sessionStorage';
import {
  validateBookingForm,
  validateDuration,
  validateVehicleNumber,
  validateVehicleType,
} from '../utils/validation';

const DURATION_OPTIONS = [1, 2, 3, 4, 6, 8, 12, 24];
const POLL_INTERVAL_MS = 15000;
const UNCERTAIN_STORAGE_PREFIX = 'parkwise_uncertain_booking_';

function isSlotCompatible(slotType, targetType) {
  if (!slotType || !targetType || targetType === 'all') return true;
  return String(slotType).trim().toLowerCase() === String(targetType).trim().toLowerCase();
}

function getUncertainStorageKey(userId) {
  return `${UNCERTAIN_STORAGE_PREFIX}${userId}`;
}

function readStoredUncertainAttempt(userId) {
  if (!userId || typeof window === 'undefined' || !window.sessionStorage) return null;
  try {
    const raw = window.sessionStorage.getItem(getUncertainStorageKey(userId));
    if (!raw) return null;
    const attempt = JSON.parse(raw);
    const p = attempt?.payload;
    if (
      !attempt ||
      !attempt.requestId ||
      !p ||
      !p.locationId ||
      !p.slotId ||
      !p.vehicleNumber ||
      !p.vehicleType ||
      !p.durationHours
    ) {
      return null;
    }
    if (attempt.userId && attempt.userId !== userId) {
      return null;
    }
    return { ...attempt, status: 'unresolved' };
  } catch {
    return null;
  }
}

function writeStoredUncertainAttempt(attempt) {
  const userId = attempt?.userId;
  if (!userId || typeof window === 'undefined' || !window.sessionStorage) {
    throw new Error('Authentication session and browser storage are required for booking recovery.');
  }
  window.sessionStorage.setItem(getUncertainStorageKey(userId), JSON.stringify(attempt));
}

function removeStoredUncertainAttempt(userId) {
  if (!userId || typeof window === 'undefined' || !window.sessionStorage) return;
  try {
    window.sessionStorage.removeItem(getUncertainStorageKey(userId));
  } catch {
    // Ignore storage removal failures
  }
}

function BookingPage({
  locationId: locationIdProp = '',
  location: initialLocation = null,
  fetchBookingData,
}) {
  const navigate = useNavigate();
  const { locationId: paramLocationId } = useParams();
  const [searchParams] = useSearchParams();
  const { user, isAuthenticated, logout } = useAuth();
  const { showToast } = useToast();

  const locationId =
    locationIdProp || paramLocationId || searchParams.get('locationId') || '';
  const hasLocationId = Boolean(String(locationId || '').trim());
  const currentUserId = user?.id || SessionStore.getUserId() || '';

  const [selectedSlot, setSelectedSlot] = useState(null);
  const [vehicleTypeFilter, setVehicleTypeFilter] = useState('all');
  const [zoneFilter, setZoneFilter] = useState('all');
  const [floorFilter, setFloorFilter] = useState('all');
  const [durationHours, setDurationHours] = useState(1);
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [vehicleType, setVehicleType] = useState('car');
  const [selectedSavedVehicleId, setSelectedSavedVehicleId] = useState('');
  const [confirmedBooking, setConfirmedBooking] = useState(null);
  const [uncertainAttempt, setUncertainAttempt] = useState(() =>
    readStoredUncertainAttempt(currentUserId)
  );
  const [formErrors, setFormErrors] = useState({});
  const [formErrorBanner, setFormErrorBanner] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [locationData, setLocationData] = useState(initialLocation);
  const [slots, setSlots] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  const [savedVehicles, setSavedVehicles] = useState([]);
  const [isInitialLoading, setIsInitialLoading] = useState(
    Boolean(hasLocationId && !initialLocation)
  );
  const [locationError, setLocationError] = useState('');
  const [reloadTick, setReloadTick] = useState(0);

  const requestSeqRef = useRef(0);
  const vehicleTypeFilterRef = useRef(vehicleTypeFilter);
  const activeLocation = locationData || initialLocation;
  const isLocationClosed = activeLocation?.status === 'closed';
  const topRecommendations = recommendations.slice(0, 3);

  const loadRecommendationsOnly = useCallback(
    async (targetType, signal) => {
      if (!hasLocationId || fetchBookingData) return;
      try {
        const filters =
          targetType && targetType !== 'all' ? { vehicleType: targetType } : {};
        const recRes = await locationService.getRecommendations(
          locationId,
          filters,
          { signal }
        );
        if (!signal?.aborted && Array.isArray(recRes?.recommendations)) {
          setRecommendations(recRes.recommendations);
        }
      } catch (err) {
        if (err?.name === 'AbortError' || err?.code === 'ERR_CANCELED') return;
        setRecommendations([]);
      }
    },
    [hasLocationId, locationId, fetchBookingData]
  );

  const refreshAvailability = useCallback(
    async (signal, { isInitial = false } = {}) => {
      if (!hasLocationId) return;
      const seq = ++requestSeqRef.current;

      if (isInitial) {
        setIsInitialLoading(true);
        setLocationError('');
      }

      try {
        const activeTypeFilter = vehicleTypeFilterRef.current;
        if (fetchBookingData) {
          const res = await fetchBookingData(
            { locationId, vehicleTypeFilter: activeTypeFilter },
            { signal }
          );
          if (seq !== requestSeqRef.current || signal?.aborted) return;
          if (res?.location) setLocationData(res.location);
          if (Array.isArray(res?.slots)) setSlots(res.slots);
          if (Array.isArray(res?.recommendations)) {
            setRecommendations(res.recommendations);
          }
          if (Array.isArray(res?.savedVehicles)) {
            setSavedVehicles(res.savedVehicles);
          }
          return;
        }

        const recFilters =
          activeTypeFilter && activeTypeFilter !== 'all'
            ? { vehicleType: activeTypeFilter }
            : {};

        const [locRes, slotsRes, recRes] = await Promise.all([
          locationService.getLocationById(locationId, { signal }),
          locationService.getLocationSlots(locationId, {}, { signal }),
          locationService
            .getRecommendations(locationId, recFilters, { signal })
            .catch((err) => {
              if (err?.name === 'AbortError' || err?.code === 'ERR_CANCELED') throw err;
              return { recommendations: [] };
            }),
        ]);

        if (seq !== requestSeqRef.current || signal?.aborted) return;

        const nextLoc = locRes?.location || null;
        const nextSlots = Array.isArray(slotsRes?.slots) ? slotsRes.slots : [];
        const nextRecs = Array.isArray(recRes?.recommendations)
          ? recRes.recommendations
          : [];

        setLocationData(nextLoc);
        setSlots(nextSlots);
        setRecommendations(nextRecs);
        setLocationError('');

        setSelectedSlot((prevSlot) => {
          if (!prevSlot) return null;
          const refreshed = nextSlots.find((s) => s.id === prevSlot.id);
          if (!refreshed || !refreshed.available) {
            return null;
          }
          return refreshed;
        });
      } catch (err) {
        if (
          seq !== requestSeqRef.current ||
          signal?.aborted ||
          err?.name === 'AbortError' ||
          err?.code === 'ERR_CANCELED'
        ) {
          return;
        }
        if (isInitial || err?.status === 404) {
          setLocationError(
            err?.message || 'Unable to load this parking location or its slot inventory.'
          );
        }
      } finally {
        if (seq === requestSeqRef.current && !signal?.aborted && isInitial) {
          setIsInitialLoading(false);
        }
      }
    },
    [hasLocationId, locationId, fetchBookingData]
  );

  // Non-blocking saved vehicles fetch for authenticated users
  useEffect(() => {
    if (!hasLocationId || !isAuthenticated || fetchBookingData) return undefined;

    const controller = new AbortController();
    vehicleService
      .getMyVehicles({ signal: controller.signal })
      .then((res) => {
        if (!controller.signal.aborted && Array.isArray(res?.vehicles)) {
          setSavedVehicles(res.vehicles);
        }
      })
      .catch(() => {
        // Saved vehicles autofill is non-blocking
      });

    return () => {
      controller.abort();
    };
  }, [hasLocationId, isAuthenticated, fetchBookingData]);

  // Initial facility, slots, and recommendations load
  useEffect(() => {
    if (!hasLocationId) return undefined;

    const controller = new AbortController();
    const runInitialLoad = async () => {
      await refreshAvailability(controller.signal, { isInitial: true });
    };
    runInitialLoad();

    return () => {
      controller.abort();
    };
  }, [hasLocationId, reloadTick, refreshAvailability]);

  // 15s visibility-aware background polling
  useEffect(() => {
    if (!hasLocationId) return undefined;

    let activeController = null;

    const triggerPoll = () => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') {
        return;
      }
      activeController?.abort();
      activeController = new AbortController();
      refreshAvailability(activeController.signal, { isInitial: false });
    };

    const intervalId = setInterval(triggerPoll, POLL_INTERVAL_MS);
    const handleVisibilityChange = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        triggerPoll();
      }
    };

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibilityChange);
    }

    return () => {
      clearInterval(intervalId);
      activeController?.abort();
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
    };
  }, [hasLocationId, refreshAvailability]);

  const zoneOptions = useMemo(() => {
    const zones = new Set();
    slots.forEach((slot) => {
      if (slot.zone) zones.add(String(slot.zone));
    });
    return Array.from(zones).sort();
  }, [slots]);

  const floorOptions = useMemo(() => {
    const floors = new Set();
    slots.forEach((slot) => {
      if (slot.floor !== undefined && slot.floor !== null && slot.floor !== '') {
        floors.add(String(slot.floor));
      }
    });
    return Array.from(floors).sort((a, b) => Number(a) - Number(b));
  }, [slots]);

  const filteredSlots = slots.filter((slot) => {
    const matchesZone = zoneFilter === 'all' || slot.zone === zoneFilter;
    const matchesFloor =
      floorFilter === 'all' || String(slot.floor) === String(floorFilter);
    return matchesZone && matchesFloor;
  });

  const estimatedTotalPaise = selectedSlot
    ? calculateEstimatedPaise(selectedSlot.pricePerHourPaise, Number(durationHours))
    : 0;

  const validateField = (fieldName, value) => {
    let result = { valid: true, error: '' };
    if (fieldName === 'vehicleType') {
      result = validateVehicleType(value);
      if (
        result.valid &&
        selectedSlot &&
        !isSlotCompatible(selectedSlot.vehicleType, value)
      ) {
        result = {
          valid: false,
          error: `This slot accepts ${selectedSlot.vehicleType} vehicles only.`,
        };
      }
    } else if (fieldName === 'vehicleNumber') {
      result = validateVehicleNumber(value);
    } else if (fieldName === 'durationHours') {
      result = validateDuration(value);
    }

    setFormErrors((prev) => ({
      ...prev,
      [fieldName]: result.valid ? '' : result.error,
    }));
  };

  const handleSelectSlot = (slotOrRec) => {
    const resolvedSlot =
      slots.find((item) => item.id === slotOrRec?.id) || slotOrRec;
    setSelectedSlot(resolvedSlot);
    setFormErrors((prev) => ({ ...prev, slotId: '', vehicleType: '' }));
    setFormErrorBanner('');

    if (resolvedSlot?.vehicleType) {
      if (
        vehicleTypeFilter !== 'all' &&
        !isSlotCompatible(resolvedSlot.vehicleType, vehicleType)
      ) {
        setVehicleType(resolvedSlot.vehicleType);
        setSelectedSavedVehicleId('');
      } else if (
        !selectedSavedVehicleId &&
        !isSlotCompatible(resolvedSlot.vehicleType, vehicleType)
      ) {
        setVehicleType(resolvedSlot.vehicleType);
      } else if (
        selectedSavedVehicleId &&
        !isSlotCompatible(resolvedSlot.vehicleType, vehicleType)
      ) {
        setFormErrors((prev) => ({
          ...prev,
          vehicleType: `This slot accepts ${resolvedSlot.vehicleType} vehicles only.`,
        }));
      }
    }
  };

  const handleSavedVehicleChange = (event) => {
    const id = event.target.value;
    setSelectedSavedVehicleId(id);
    setFormErrorBanner('');
    if (!id) return;

    const chosen = savedVehicles.find((v) => v.id === id);
    if (!chosen) return;

    const nextType = (chosen.type || 'car').toLowerCase();
    setVehicleNumber(chosen.registrationNumber || '');
    setVehicleType(nextType);

    if (selectedSlot && !isSlotCompatible(selectedSlot.vehicleType, nextType)) {
      setFormErrors((prev) => ({
        ...prev,
        vehicleNumber: '',
        vehicleType: `This slot accepts ${selectedSlot.vehicleType} vehicles only.`,
      }));
    } else {
      setFormErrors((prev) => ({ ...prev, vehicleNumber: '', vehicleType: '' }));
    }
  };

  const redirectToLoginForBooking = useCallback(() => {
    const returnTarget = `/booking/${encodeURIComponent(locationId)}`;
    navigate(`/login?returnUrl=${encodeURIComponent(returnTarget)}`);
  }, [locationId, navigate]);

  const handleSubmissionError = (err, attemptRecord) => {
    if (err?.status === 401) {
      // Keep recovery state intact across login expiry and same-user re-login
      showToast('Please sign in again to complete your booking.', 'warning');
      logout();
      redirectToLoginForBooking();
      return;
    }

    if (err?.status === 409) {
      if (err.code === 'SLOT_UNAVAILABLE' || err.code === 'SLOT_NOT_ENABLED') {
        removeStoredUncertainAttempt(attemptRecord.userId);
        setUncertainAttempt(null);
        const msg =
          'This parking slot was just taken by another driver. Please choose another slot.';
        setFormErrorBanner(msg);
        showToast(msg, 'error');
        setSelectedSlot(null);
        refreshAvailability(undefined, { isInitial: false });
        return;
      }

      if (err.code === 'REQUEST_ID_REUSED') {
        const msg =
          'Request ID Conflict: This request identifier was already submitted with different details.';
        setFormErrorBanner(msg);
        showToast(msg, 'error');
        return;
      }

      if (err.code === 'LOCATION_NOT_ACTIVE') {
        removeStoredUncertainAttempt(attemptRecord.userId);
        setUncertainAttempt(null);
        const msg = 'This facility is currently closed and not accepting bookings.';
        setFormErrorBanner(msg);
        showToast(msg, 'error');
        refreshAvailability(undefined, { isInitial: false });
        return;
      }

      if (err.code === 'VEHICLE_TYPE_MISMATCH') {
        removeStoredUncertainAttempt(attemptRecord.userId);
        setUncertainAttempt(null);
        const msg = err.message || 'Vehicle type mismatch for this slot.';
        setFormErrorBanner(msg);
        showToast(msg, 'error');
        return;
      }
    }

    if (err?.status === 400 || (err?.status === 404 && err.code === 'LOCATION_NOT_FOUND')) {
      removeStoredUncertainAttempt(attemptRecord.userId);
      setUncertainAttempt(null);
      const msg = err.message || 'Validation failed. Please check the booking form.';
      setFormErrorBanner(msg);
      showToast(msg, 'error');
      if (err?.status === 404 && err.code === 'LOCATION_NOT_FOUND') {
        setLocationError(msg);
      }
      return;
    }

    // Network failure, timeout, or 5xx error -> outcome is uncertain; keep attempt saved for safe retry
    const uncertainRecord = { ...attemptRecord, status: 'uncertain' };
    try {
      writeStoredUncertainAttempt(uncertainRecord);
    } catch {
      // Keep React state record even if storage quota failed
    }
    setUncertainAttempt(uncertainRecord);
    showToast(
      err?.message ||
        'Connection interrupted. Your booking attempt was preserved for safe retry.',
      'warning'
    );
  };

  const executeBookingAttempt = async (payload, attemptRecord) => {
    setIsSubmitting(true);
    try {
      const response = await bookingService.createBooking(payload);

      if (!response || !response.success || !response.booking || !response.booking.id) {
        throw new Error('Server returned an unexpected booking response structure.');
      }

      removeStoredUncertainAttempt(attemptRecord.userId);
      setUncertainAttempt(null);
      setConfirmedBooking(response.booking);
      setSelectedSlot(null);
      setFormErrors({});
      setFormErrorBanner('');

      showToast(
        response.idempotentRetry
          ? `Booking confirmed! Replayed existing reservation (${response.booking.id}).`
          : `Slot ${response.booking.slotCode} successfully booked!`,
        'success'
      );

      if (payload.locationId === locationId) {
        refreshAvailability(undefined, { isInitial: false });
      }
    } catch (err) {
      handleSubmissionError(err, attemptRecord);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBookingSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting) return;
    setFormErrorBanner('');

    if (uncertainAttempt) {
      const attemptLoc =
        uncertainAttempt.payload?.locationId || uncertainAttempt.locationId;
      const msg =
        attemptLoc && attemptLoc !== locationId
          ? `You have an unresolved booking attempt for facility "${attemptLoc}". Resolve or discard it before making a new booking.`
          : 'You have an unresolved booking attempt in flight. Retry or discard it before submitting a new booking.';
      setFormErrorBanner(msg);
      showToast(msg, 'warning');
      return;
    }

    if (isLocationClosed) {
      setFormErrorBanner(
        'This parking facility is currently closed. Bookings are unavailable.'
      );
      return;
    }

    const result = validateBookingForm({
      slotId: selectedSlot?.id || '',
      vehicleType,
      vehicleNumber,
      durationHours,
    });

    const mergedErrors = { ...result.errors };
    if (selectedSlot && !isSlotCompatible(selectedSlot.vehicleType, vehicleType)) {
      mergedErrors.vehicleType = `This slot accepts ${selectedSlot.vehicleType} vehicles only.`;
    }

    if (Object.keys(mergedErrors).length > 0) {
      setFormErrors(mergedErrors);
      return;
    }

    if (!isAuthenticated || !currentUserId) {
      showToast('Please log in to confirm your parking booking.', 'warning');
      redirectToLoginForBooking();
      return;
    }

    setFormErrors({});
    const requestId = bookingService.createRequestId();
    const payload = {
      locationId: String(locationId).trim(),
      slotId: String(selectedSlot.id).trim(),
      vehicleNumber: vehicleNumber.trim().replace(/\s+/g, ' ').toUpperCase(),
      vehicleType: String(vehicleType).trim().toLowerCase(),
      durationHours: Number(durationHours),
      requestId,
    };

    const attemptRecord = {
      payload,
      requestId,
      userId: currentUserId,
      locationId: payload.locationId,
      timestamp: Date.now(),
      status: 'in_flight',
    };

    try {
      writeStoredUncertainAttempt(attemptRecord);
    } catch (storageErr) {
      const msg = `Session storage failure: ${
        storageErr?.message || 'Unable to secure recovery state'
      }. Booking cancelled.`;
      setFormErrorBanner(msg);
      showToast(msg, 'error');
      return;
    }

    setUncertainAttempt(attemptRecord);
    await executeBookingAttempt(payload, attemptRecord);
  };

  const handleRetryUncertain = async () => {
    if (!uncertainAttempt || isSubmitting) return;
    if (!isAuthenticated || !currentUserId) {
      showToast('Please sign in again to recover your booking.', 'warning');
      redirectToLoginForBooking();
      return;
    }
    if (uncertainAttempt.userId && uncertainAttempt.userId !== currentUserId) {
      setFormErrorBanner(
        'Unauthorized: This booking attempt belongs to a different account.'
      );
      return;
    }
    setFormErrorBanner('');
    await executeBookingAttempt(uncertainAttempt.payload, uncertainAttempt);
  };

  const handleDiscardUncertain = () => {
    removeStoredUncertainAttempt(currentUserId);
    setUncertainAttempt(null);
    setFormErrorBanner('');
  };

  const handleResetFilters = () => {
    vehicleTypeFilterRef.current = 'all';
    setVehicleTypeFilter('all');
    setZoneFilter('all');
    setFloorFilter('all');
    loadRecommendationsOnly('all');
  };

  const uncertainLocId =
    uncertainAttempt?.payload?.locationId || uncertainAttempt?.locationId;
  const isUncertainOtherLocation = Boolean(
    uncertainLocId && locationId && uncertainLocId !== locationId
  );

  return (
    <div className="page-container px-4 py-6 sm:px-6 lg:py-8">
      {!hasLocationId ? (
        <ErrorState
          title="Location Selection Required"
          message="No parking location was specified. Please choose a parking facility from our locations directory to view available slots."
          retryLabel="Browse Parking Locations"
          onRetry={() => navigate('/locations')}
        />
      ) : isInitialLoading ? (
        <LoadingSpinner message="Loading parking facility and slot availability..." />
      ) : locationError ? (
        <ErrorState
          title="Unable to Load Facility"
          message={locationError}
          retryLabel="Retry Loading"
          onRetry={() => setReloadTick((prev) => prev + 1)}
        />
      ) : (
        <>
          <header className="page-header">
            <div className="section-header">
              <div>
                <h1 className="page-title">
                  {activeLocation?.name || 'Book a Slot'}
                </h1>
                <p className="page-subtitle">
                  {activeLocation?.address ||
                    'Filter parking slots by vehicle type, zone, or floor and review rule-based recommendations before confirming.'}
                </p>
              </div>
              {activeLocation?.status && (
                <StatusBadge status={activeLocation.status} />
              )}
            </div>
          </header>

          {isLocationClosed && (
            <div className="status-alert status-alert--closed" role="alert">
              <strong>Facility Temporarily Closed:</strong>{' '}
              {activeLocation?.unavailableReason ||
                'This parking location is currently closed. Slot booking is unavailable.'}
            </div>
          )}

          {uncertainAttempt && (
            <div className="uncertain-banner" role="alert" aria-live="assertive">
              <div className="min-w-0 flex-1">
                <strong>Connection Disrupted — Booking Status Uncertain</strong>
                <p>
                  {isUncertainOtherLocation
                    ? `Unresolved booking attempt at facility "${uncertainLocId}" (Request ID: ${uncertainAttempt.requestId}). New bookings are paused until resolved.`
                    : `Request ID ${uncertainAttempt.requestId} is preserved in your session. You can safely retry using the exact same Request ID without double-booking.`}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {isUncertainOtherLocation && (
                  <Link
                    to={`/booking/${encodeURIComponent(uncertainLocId)}`}
                    className="btn btn-outline btn-sm"
                  >
                    Return to Facility
                  </Link>
                )}
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={isSubmitting}
                  onClick={handleRetryUncertain}
                >
                  {isSubmitting ? 'Retrying...' : 'Retry Same Request'}
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  disabled={isSubmitting}
                  onClick={handleDiscardUncertain}
                >
                  Discard Attempt
                </button>
              </div>
            </div>
          )}

          {confirmedBooking && (
            <section
              className="confirmation-card"
              aria-labelledby="confirmation-heading"
            >
              <div className="section-header">
                <h2 id="confirmation-heading">Booking Confirmed!</h2>
                <StatusBadge status={confirmedBooking.status || 'active'} />
              </div>
              <div className="confirmation-details-grid">
                <div>
                  <span className="detail-muted">Booking Reference:</span>{' '}
                  <strong>{confirmedBooking.id || '—'}</strong>
                </div>
                <div>
                  <span className="detail-muted">Slot:</span>{' '}
                  <strong>{confirmedBooking.slotCode || '—'}</strong>
                </div>
                <div>
                  <span className="detail-muted">Vehicle:</span>{' '}
                  <strong>
                    {getVehicleTypeLabel(confirmedBooking.vehicle?.type || 'car')} (
                    {confirmedBooking.vehicle?.registrationNumber || '—'})
                  </strong>
                </div>
                <div>
                  <span className="detail-muted">Duration &amp; Start:</span>{' '}
                  <strong>
                    {formatDuration(confirmedBooking.durationHours)} —{' '}
                    {formatDateTime(confirmedBooking.startTime)}
                  </strong>
                </div>
                <div>
                  <span className="detail-muted">Authoritative Total Price:</span>{' '}
                  <strong>
                    {formatPaiseToRupees(confirmedBooking.totalPaise || 0)}
                  </strong>
                </div>
              </div>
              <div className="cta-actions flex flex-wrap gap-2">
                <Link to="/locations" className="btn btn-primary btn-sm">
                  Find Another Location
                </Link>
                <Link to="/dashboard" className="btn btn-outline btn-sm">
                  Go to Dashboard
                </Link>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => setConfirmedBooking(null)}
                >
                  Book Another Slot Here
                </button>
              </div>
            </section>
          )}

          <div className="booking-layout grid grid-cols-1 gap-6 lg:grid-cols-[1.4fr_0.8fr] lg:items-start">
            <div className="booking-main-col min-w-0">
              <section
                className="filters-section p-4 sm:p-5"
                aria-label="Filter parking slots"
              >
                <form
                  className="filters-form grid grid-cols-1 gap-3 sm:grid-cols-2 lg:flex lg:flex-wrap lg:items-end lg:gap-4"
                  role="search"
                  onSubmit={(event) => event.preventDefault()}
                >
                  <div className="filter-field">
                    <label htmlFor="filter-vehicle-type">Vehicle Type</label>
                    <select
                      id="filter-vehicle-type"
                      name="filterVehicleType"
                      value={vehicleTypeFilter}
                      onChange={(event) => {
                        const next = event.target.value;
                        vehicleTypeFilterRef.current = next;
                        setVehicleTypeFilter(next);
                        if (next !== 'all') {
                          setVehicleType(next);
                        }
                        loadRecommendationsOnly(next);
                      }}
                    >
                      <option value="all">All Types</option>
                      <option value="car">Car</option>
                      <option value="bike">Bike / 2-Wheeler</option>
                      <option value="ev">Electric Vehicle (EV)</option>
                    </select>
                  </div>

                  <div className="filter-field">
                    <label htmlFor="filter-zone">Zone</label>
                    <select
                      id="filter-zone"
                      name="filterZone"
                      value={zoneFilter}
                      onChange={(event) => setZoneFilter(event.target.value)}
                    >
                      <option value="all">All Zones</option>
                      {zoneOptions.map((zone) => (
                        <option key={zone} value={zone}>
                          Zone {zone}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="filter-field">
                    <label htmlFor="filter-floor">Floor</label>
                    <select
                      id="filter-floor"
                      name="filterFloor"
                      value={floorFilter}
                      onChange={(event) => setFloorFilter(event.target.value)}
                    >
                      <option value="all">All Floors</option>
                      {floorOptions.map((floor) => (
                        <option key={floor} value={floor}>
                          {floor === '0' ? 'Ground (0)' : `Floor ${floor}`}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="filter-actions">
                    <button
                      type="button"
                      className="btn btn-outline"
                      onClick={handleResetFilters}
                    >
                      Reset Filters
                    </button>
                  </div>
                </form>
              </section>

              <section
                className="section-block"
                aria-labelledby="recommendations-heading"
              >
                <div className="section-header">
                  <h2 id="recommendations-heading">Recommended Slots</h2>
                  <span className="category-badge">Rule-Based</span>
                </div>

                {topRecommendations.length === 0 ? (
                  <EmptyState
                    title="No matching recommendations"
                    message={
                      isLocationClosed
                        ? 'Recommendations are unavailable while this facility is closed.'
                        : 'No available recommended slots match your current vehicle filter.'
                    }
                  />
                ) : (
                  <div className="cards-grid-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {topRecommendations.map((rec) => (
                      <RecommendationCard
                        key={rec.id}
                        recommendation={rec}
                        isSelected={selectedSlot?.id === rec.id}
                        onSelect={handleSelectSlot}
                      />
                    ))}
                  </div>
                )}
              </section>

              <section className="section-block" aria-labelledby="slot-map-heading">
                <div className="section-header">
                  <h2 id="slot-map-heading">Parking Map</h2>
                  <span className="results-count">
                    {filteredSlots.length} slot
                    {filteredSlots.length === 1 ? '' : 's'}
                  </span>
                </div>

                {filteredSlots.length === 0 ? (
                  <EmptyState
                    title="No Slots Available"
                    message={
                      isLocationClosed
                        ? 'This facility is temporarily closed.'
                        : 'No parking slots match the selected zone or floor criteria.'
                    }
                    actionLabel={!isLocationClosed ? 'Reset Filters' : undefined}
                    onAction={!isLocationClosed ? handleResetFilters : undefined}
                  />
                ) : (
                  <div
                    className="slots-grid grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4"
                    role="list"
                  >
                    {filteredSlots.map((slot) => (
                      <SlotCard
                        key={slot.id}
                        slot={slot}
                        isSelected={selectedSlot?.id === slot.id}
                        isCompatible={isSlotCompatible(
                          slot.vehicleType,
                          vehicleTypeFilter
                        )}
                        isLocationClosed={isLocationClosed}
                        onSelect={handleSelectSlot}
                      />
                    ))}
                  </div>
                )}
              </section>
            </div>

            <aside
              className="booking-side-col min-w-0"
              aria-labelledby="booking-panel-title"
            >
              <div className="booking-panel p-4 sm:p-5">
                <h2 id="booking-panel-title" className="panel-title">
                  Confirm Booking
                </h2>

                {selectedSlot ? (
                  <div className="panel-slot-summary">
                    <div>
                      <strong>Slot {selectedSlot.code}</strong>
                      <div className="field-help">
                        {getVehicleTypeLabel(selectedSlot.vehicleType || 'car')}
                      </div>
                    </div>
                    <span>
                      {formatPaiseToRupees(selectedSlot.pricePerHourPaise)} / hr
                    </span>
                  </div>
                ) : (
                  <p className="panel-empty-hint">
                    Select an available slot from the map or recommended list to
                    complete your booking details.
                  </p>
                )}

                {formErrors.slotId && (
                  <p id="booking-slot-error" className="form-error" role="alert">
                    {formErrors.slotId}
                  </p>
                )}

                <form
                  id="booking-form"
                  className="stack-form"
                  aria-label="Parking booking form"
                  onSubmit={handleBookingSubmit}
                  noValidate
                >
                  <div className="form-group">
                    <label htmlFor="saved-vehicle-select">
                      Choose a saved vehicle (Optional)
                    </label>
                    <select
                      id="saved-vehicle-select"
                      value={selectedSavedVehicleId}
                      disabled={Boolean(uncertainAttempt) || isSubmitting}
                      onChange={handleSavedVehicleChange}
                    >
                      <option value="">-- Manual Entry / Choose a vehicle --</option>
                      {savedVehicles.map((vehicle) => (
                        <option key={vehicle.id} value={vehicle.id}>
                          {vehicle.registrationNumber} ({vehicle.type})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label htmlFor="vehicle-type">Vehicle Type</label>
                    <select
                      id="vehicle-type"
                      name="vehicleType"
                      required
                      value={vehicleType}
                      disabled={isSubmitting}
                      aria-invalid={Boolean(formErrors.vehicleType)}
                      aria-describedby={
                        formErrors.vehicleType ? 'booking-type-error' : undefined
                      }
                      onChange={(event) => {
                        const val = event.target.value;
                        setVehicleType(val);
                        setFormErrorBanner('');
                        if (selectedSavedVehicleId) {
                          const saved = savedVehicles.find(
                            (v) => v.id === selectedSavedVehicleId
                          );
                          if (saved && saved.type !== val) {
                            setSelectedSavedVehicleId('');
                          }
                        }
                        validateField('vehicleType', val);
                      }}
                      onBlur={() => validateField('vehicleType', vehicleType)}
                    >
                      <option value="car">Car</option>
                      <option value="bike">Bike / 2-Wheeler</option>
                      <option value="ev">Electric Vehicle (EV)</option>
                    </select>
                    {formErrors.vehicleType && (
                      <p id="booking-type-error" className="form-error" role="alert">
                        {formErrors.vehicleType}
                      </p>
                    )}
                  </div>

                  <div className="form-group">
                    <label htmlFor="vehicle-number">Vehicle Number</label>
                    <input
                      type="text"
                      id="vehicle-number"
                      name="vehicleNumber"
                      placeholder="e.g. MH12AB1234"
                      autoComplete="off"
                      required
                      maxLength={15}
                      value={vehicleNumber}
                      disabled={isSubmitting}
                      aria-invalid={Boolean(formErrors.vehicleNumber)}
                      aria-describedby={
                        formErrors.vehicleNumber
                          ? 'booking-number-error'
                          : undefined
                      }
                      onChange={(event) => {
                        const val = event.target.value;
                        setVehicleNumber(val);
                        setFormErrorBanner('');
                        if (formErrors.vehicleNumber) {
                          validateField('vehicleNumber', val);
                        }
                      }}
                      onBlur={() => validateField('vehicleNumber', vehicleNumber)}
                    />
                    {formErrors.vehicleNumber && (
                      <p
                        id="booking-number-error"
                        className="form-error"
                        role="alert"
                      >
                        {formErrors.vehicleNumber}
                      </p>
                    )}
                  </div>

                  <div className="form-group">
                    <label htmlFor="duration-hours">Duration</label>
                    <select
                      id="duration-hours"
                      name="durationHours"
                      required
                      value={durationHours}
                      disabled={isSubmitting}
                      aria-invalid={Boolean(formErrors.durationHours)}
                      aria-describedby={
                        formErrors.durationHours
                          ? 'booking-duration-error'
                          : undefined
                      }
                      onChange={(event) => {
                        const val = Number(event.target.value);
                        setDurationHours(val);
                        setFormErrorBanner('');
                        if (formErrors.durationHours) {
                          validateField('durationHours', val);
                        }
                      }}
                      onBlur={() => validateField('durationHours', durationHours)}
                    >
                      {DURATION_OPTIONS.map((hours) => (
                        <option key={hours} value={hours}>
                          {hours === 1
                            ? '1 hour'
                            : hours === 24
                              ? '24 hours (Full Day)'
                              : `${hours} hours`}
                        </option>
                      ))}
                    </select>
                    {formErrors.durationHours && (
                      <p
                        id="booking-duration-error"
                        className="form-error"
                        role="alert"
                      >
                        {formErrors.durationHours}
                      </p>
                    )}
                  </div>

                  <div className="price-calculator" aria-live="polite">
                    <div>
                      <p className="price-label">Estimated Total (Estimate)</p>
                      <p className="price-breakdown">
                        {selectedSlot
                          ? `${formatPaiseToRupees(selectedSlot.pricePerHourPaise)}/hr × ${durationHours} hr`
                          : 'Select a slot to calculate estimate'}
                      </p>
                    </div>
                    <p className="price-total">
                      {formatPaiseToRupees(estimatedTotalPaise)}
                    </p>
                  </div>

                  {formErrorBanner && (
                    <div className="form-error-banner" role="alert">
                      {formErrorBanner}
                    </div>
                  )}

                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={isLocationClosed || isSubmitting || Boolean(uncertainAttempt)}
                  >
                    {isSubmitting ? 'Securing Slot...' : 'Confirm Booking'}
                  </button>
                </form>
              </div>
            </aside>
          </div>
        </>
      )}
    </div>
  );
}

export default BookingPage;
