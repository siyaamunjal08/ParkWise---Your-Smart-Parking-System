import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import ConfirmModal from '../components/common/ConfirmModal';
import EmptyState from '../components/common/EmptyState';
import ErrorState from '../components/common/ErrorState';
import LoadingSpinner from '../components/common/LoadingSpinner';
import Modal from '../components/common/Modal';
import StatCard from '../components/common/StatCard';
import BookingCard from '../components/dashboard/BookingCard';
import VehicleCard from '../components/dashboard/VehicleCard';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useCountdown } from '../hooks/useCountdown';
import bookingService from '../services/bookingService';
import vehicleService from '../services/vehicleService';
import { validateVehicleType } from '../utils/validation';

const DASHBOARD_POLL_MS = 30000;

function validateSavedVehicle(regRaw, typeRaw, labelRaw) {
  const errors = {};
  const reg = String(regRaw ?? '').trim();
  const label = String(labelRaw ?? '').trim();

  if (!reg) {
    errors.registrationNumber = 'Registration number is required.';
  } else if (reg.length < 2 || reg.length > 20) {
    errors.registrationNumber =
      'Registration number must be between 2 and 20 characters.';
  }

  const typeResult = validateVehicleType(typeRaw);
  if (!typeResult.valid) {
    errors.type = typeResult.error;
  }

  if (label.length > 50) {
    errors.label = 'Nickname cannot exceed 50 characters.';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

function DashboardPage({
  user: userProp = null,
  fetchDashboardData,
}) {
  const navigate = useNavigate();
  const {
    user: authUser,
    isAuthenticated,
    authLoading,
    logout,
  } = useAuth();
  const { showToast } = useToast();

  const currentUser = userProp || authUser;
  const shouldUseLiveApi = !fetchDashboardData;

  const [activeBookings, setActiveBookings] = useState([]);
  const [counts, setCounts] = useState({
    total: 0,
    active: 0,
    completed: 0,
    cancelled: 0,
  });
  const [savedVehicles, setSavedVehicles] = useState([]);
  const [serverClockOffsetMs, setServerClockOffsetMs] = useState(0);
  const [isLoading, setIsLoading] = useState(Boolean(shouldUseLiveApi));
  const [loadError, setLoadError] = useState('');
  const [reloadTick, setReloadTick] = useState(0);

  const [isVehicleModalOpen, setIsVehicleModalOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState(null);
  const [vehicleRegInput, setVehicleRegInput] = useState('');
  const [vehicleTypeInput, setVehicleTypeInput] = useState('car');
  const [vehicleLabelInput, setVehicleLabelInput] = useState('');
  const [vehicleErrors, setVehicleErrors] = useState({});
  const [vehicleModalError, setVehicleModalError] = useState('');
  const [isSavingVehicle, setIsSavingVehicle] = useState(false);

  const [deleteTargetVehicle, setDeleteTargetVehicle] = useState(null);
  const [isDeletingVehicle, setIsDeletingVehicle] = useState(false);
  const [deleteVehicleError, setDeleteVehicleError] = useState('');

  const [cancelTargetBooking, setCancelTargetBooking] = useState(null);
  const [pendingCancelIds, setPendingCancelIds] = useState(() => new Set());
  const [confirmedCancelIds, setConfirmedCancelIds] = useState(() => new Set());
  const [cancelModalError, setCancelModalError] = useState('');

  const requestSeqRef = useRef(0);

  useEffect(() => {
    if (shouldUseLiveApi && !authLoading && !isAuthenticated) {
      navigate('/login?returnUrl=%2Fdashboard', { replace: true });
    }
  }, [shouldUseLiveApi, authLoading, isAuthenticated, navigate]);

  const loadData = useCallback(
    async (signal, { silent = false, rethrow = false } = {}) => {
      if (shouldUseLiveApi && (!isAuthenticated || authLoading)) return;
      const seq = ++requestSeqRef.current;

      if (!silent) {
        setIsLoading(true);
        setLoadError('');
      }

      try {
        let bookingsRes;
        let vehiclesRes;

        if (fetchDashboardData) {
          const res = await fetchDashboardData({ signal });
          bookingsRes = res;
          vehiclesRes = res;
        } else {
          [bookingsRes, vehiclesRes] = await Promise.all([
            bookingService.getMyBookings(
              { status: 'active', limit: 20 },
              { signal }
            ),
            vehicleService.getMyVehicles({ signal }).catch((err) => {
              if (err?.name === 'AbortError' || err?.code === 'ERR_CANCELED') {
                throw err;
              }
              if (err?.status === 401) throw err;
              return { vehicles: null };
            }),
          ]);
        }

        if (seq !== requestSeqRef.current || signal?.aborted) return;

        if (bookingsRes?.serverTime) {
          const offset = new Date(bookingsRes.serverTime).getTime() - Date.now();
          if (Number.isFinite(offset)) setServerClockOffsetMs(offset);
        }
        if (Array.isArray(bookingsRes?.bookings)) {
          setActiveBookings(bookingsRes.bookings);
        }
        if (bookingsRes?.counts) {
          setCounts(bookingsRes.counts);
        }
        if (Array.isArray(vehiclesRes?.vehicles)) {
          setSavedVehicles(vehiclesRes.vehicles);
        }
        setLoadError('');
      } catch (err) {
        if (
          seq !== requestSeqRef.current ||
          signal?.aborted ||
          err?.name === 'AbortError' ||
          err?.code === 'ERR_CANCELED'
        ) {
          return;
        }

        if (err?.status === 401) {
          logout();
          navigate('/login?returnUrl=%2Fdashboard', { replace: true });
          return;
        }

        if (!silent) {
          setLoadError(err?.message || 'Unable to load dashboard data.');
        }
        if (rethrow) {
          throw err;
        }
      } finally {
        if (seq === requestSeqRef.current && !signal?.aborted && !silent) {
          setIsLoading(false);
        }
      }
    },
    [
      shouldUseLiveApi,
      isAuthenticated,
      authLoading,
      fetchDashboardData,
      logout,
      navigate,
    ]
  );

  const handleZeroCrossing = useCallback(() => {
    loadData(undefined, { silent: true });
  }, [loadData]);

  const { getRemainingText } = useCountdown(activeBookings, {
    serverClockOffsetMs,
    enabled: activeBookings.length > 0,
    onZeroCrossing: handleZeroCrossing,
    cooldownMs: 8000,
  });

  useEffect(() => {
    if (shouldUseLiveApi && (authLoading || !isAuthenticated)) return undefined;

    const controller = new AbortController();
    const runInitialLoad = async () => {
      await loadData(controller.signal, { silent: false });
    };
    runInitialLoad();

    return () => {
      controller.abort();
    };
  }, [shouldUseLiveApi, authLoading, isAuthenticated, reloadTick, loadData]);

  useEffect(() => {
    if (shouldUseLiveApi && (authLoading || !isAuthenticated)) return undefined;

    let activeController = null;
    const poll = () => {
      if (typeof document !== 'undefined' && document.hidden) return;
      activeController?.abort();
      activeController = new AbortController();
      loadData(activeController.signal, { silent: true });
    };

    const intervalId = setInterval(poll, DASHBOARD_POLL_MS);
    const handleVisibilityChange = () => {
      if (typeof document !== 'undefined' && !document.hidden) {
        poll();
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
  }, [shouldUseLiveApi, authLoading, isAuthenticated, loadData]);

  const hasMoreActiveBookings = counts.active > activeBookings.length;

  const openAddVehicleModal = () => {
    setEditingVehicle(null);
    setVehicleRegInput('');
    setVehicleTypeInput('car');
    setVehicleLabelInput('');
    setVehicleErrors({});
    setVehicleModalError('');
    setIsVehicleModalOpen(true);
  };

  const openEditVehicleModal = (vehicle) => {
    setEditingVehicle(vehicle);
    setVehicleRegInput(vehicle.registrationNumber || '');
    setVehicleTypeInput(vehicle.type || 'car');
    setVehicleLabelInput(vehicle.label || '');
    setVehicleErrors({});
    setVehicleModalError('');
    setIsVehicleModalOpen(true);
  };

  const handleCloseVehicleModal = () => {
    if (isSavingVehicle) return;
    setIsVehicleModalOpen(false);
    setEditingVehicle(null);
    setVehicleErrors({});
    setVehicleModalError('');
  };

  const validateVehicleField = (fieldName, regVal, typeVal, labelVal) => {
    const result = validateSavedVehicle(regVal, typeVal, labelVal);
    setVehicleErrors((prev) => ({
      ...prev,
      [fieldName]: result.errors[fieldName] || '',
    }));
  };

  const handleSaveVehicleSubmit = async (event) => {
    event.preventDefault();
    if (isSavingVehicle) return;
    setVehicleModalError('');

    const result = validateSavedVehicle(
      vehicleRegInput,
      vehicleTypeInput,
      vehicleLabelInput
    );
    if (!result.valid) {
      setVehicleErrors(result.errors);
      return;
    }

    const payload = {
      registrationNumber: vehicleRegInput.trim().replace(/\s+/g, ' ').toUpperCase(),
      type: vehicleTypeInput,
      label: vehicleLabelInput.trim(),
    };

    setIsSavingVehicle(true);
    try {
      if (editingVehicle) {
        const res = await vehicleService.updateVehicle(editingVehicle.id, payload);
        if (res?.vehicle) {
          setSavedVehicles((prev) =>
            prev.map((v) => (v.id === editingVehicle.id ? res.vehicle : v))
          );
        }
        showToast('Saved vehicle updated.', 'success');
      } else {
        const res = await vehicleService.createVehicle(payload);
        if (res?.vehicle) {
          setSavedVehicles((prev) => [res.vehicle, ...prev]);
        }
        showToast('Vehicle saved for fast booking autofill.', 'success');
      }
      setIsVehicleModalOpen(false);
      setEditingVehicle(null);
      setVehicleErrors({});
    } catch (err) {
      if (err?.status === 401) {
        logout();
        navigate('/login?returnUrl=%2Fdashboard', { replace: true });
        return;
      }
      setVehicleModalError(err?.message || 'Unable to save vehicle details.');
    } finally {
      setIsSavingVehicle(false);
    }
  };

  const handleConfirmDeleteVehicle = async () => {
    if (!deleteTargetVehicle || isDeletingVehicle) return;
    setDeleteVehicleError('');
    setIsDeletingVehicle(true);
    try {
      await vehicleService.deleteVehicle(deleteTargetVehicle.id);
      setSavedVehicles((prev) =>
        prev.filter((v) => v.id !== deleteTargetVehicle.id)
      );
      setDeleteTargetVehicle(null);
      showToast('Vehicle removed from saved list.', 'info');
    } catch (err) {
      if (err?.status === 401) {
        logout();
        navigate('/login?returnUrl=%2Fdashboard', { replace: true });
        return;
      }
      setDeleteVehicleError(err?.message || 'Unable to remove saved vehicle.');
    } finally {
      setIsDeletingVehicle(false);
    }
  };

  const handleConfirmCancelBooking = async () => {
    const target = cancelTargetBooking;
    if (!target) return;
    const bookingId = target.id;
    if (pendingCancelIds.has(bookingId) || confirmedCancelIds.has(bookingId)) {
      return;
    }

    setCancelModalError('');
    setPendingCancelIds((prev) => new Set(prev).add(bookingId));

    try {
      const res = await bookingService.cancelBooking(bookingId);
      if (res?.serverTime) {
        const offset = new Date(res.serverTime).getTime() - Date.now();
        if (Number.isFinite(offset)) setServerClockOffsetMs(offset);
      }

      setConfirmedCancelIds((prev) => new Set(prev).add(bookingId));
      setCancelTargetBooking(null);

      const returnedStatus = res?.booking?.status;
      const slotLabel = target.slotCode ? `Slot ${target.slotCode}` : 'your slot';
      if (returnedStatus === 'completed') {
        showToast(
          `Booking for ${slotLabel} had already expired and is marked completed.`,
          'info'
        );
      } else {
        showToast(`Booking for ${slotLabel} has been cancelled.`, 'success');
      }

      try {
        await loadData(undefined, { silent: true, rethrow: true });
      } catch {
        // Keep card marked confirmed-cancelled so user can safely retry list refresh
      }
    } catch (err) {
      if (err?.status === 401) {
        logout();
        navigate('/login?returnUrl=%2Fdashboard', { replace: true });
        return;
      }
      setCancelModalError(err?.message || 'Unable to cancel booking.');
    } finally {
      setPendingCancelIds((prev) => {
        const next = new Set(prev);
        next.delete(bookingId);
        return next;
      });
    }
  };

  if (shouldUseLiveApi && authLoading) {
    return (
      <div className="page-container px-4 py-6 sm:px-6 lg:py-8">
        <LoadingSpinner message="Verifying your session..." />
      </div>
    );
  }

  return (
    <>
      <div className="page-container px-4 py-6 sm:px-6 lg:py-8">
        <section
          className="welcome-banner flex flex-col items-start justify-between gap-4 p-4 sm:flex-row sm:items-center sm:p-5"
          aria-labelledby="welcome-heading"
        >
          <div>
            <h1 id="welcome-heading">
              Welcome back,{' '}
              {currentUser?.name ? currentUser.name.split(' ')[0] : 'there'}
              {currentUser?.role === 'admin' ? ' (Admin)' : ''}!
            </h1>
            <p className="page-subtitle">
              Manage your reservations, view live parking timers, and access quick
              actions.
            </p>
          </div>
          <Link to="/locations" className="btn btn-primary">
            Book a Slot
          </Link>
        </section>

        {isLoading ? (
          <LoadingSpinner message="Loading active reservations and saved vehicles..." />
        ) : loadError ? (
          <ErrorState
            title="Unable to Load Dashboard"
            message={loadError}
            retryLabel="Retry Dashboard"
            onRetry={() => setReloadTick((prev) => prev + 1)}
          />
        ) : (
          <>
            <section className="section-block" aria-label="Your parking statistics">
              <div className="statistics-grid grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <StatCard
                  valueId="stat-total-bookings"
                  labelId="stat-total-bookings-label"
                  value={counts.total}
                  label="Total Bookings"
                />
                <StatCard
                  valueId="stat-active-bookings"
                  labelId="stat-active-bookings-label"
                  value={counts.active}
                  label="Active Now"
                />
                <StatCard
                  valueId="stat-completed-bookings"
                  labelId="stat-completed-bookings-label"
                  value={counts.completed}
                  label="Completed"
                />
                <StatCard
                  valueId="stat-cancelled-bookings"
                  labelId="stat-cancelled-bookings-label"
                  value={counts.cancelled}
                  label="Cancelled"
                />
              </div>
            </section>

            <section
              className="section-block"
              aria-labelledby="active-bookings-heading"
            >
              <div className="section-header">
                <h2 id="active-bookings-heading">
                  Active Bookings ({activeBookings.length})
                </h2>
                <Link to="/history" className="btn btn-outline btn-sm">
                  View all history &rarr;
                </Link>
              </div>

              {activeBookings.length === 0 ? (
                <EmptyState
                  title="No active bookings"
                  message="You don't have any active parking sessions right now."
                  actionLabel="Find Parking"
                  onAction={() => navigate('/locations')}
                />
              ) : (
                <div className="cards-stack">
                  {activeBookings.map((booking) => (
                    <BookingCard
                      key={booking.id}
                      booking={booking}
                      remainingText={getRemainingText(booking.endTime)}
                      isCancelling={pendingCancelIds.has(booking.id)}
                      isConfirmedCancelled={confirmedCancelIds.has(booking.id)}
                      onCancel={(target) => {
                        setCancelModalError('');
                        setCancelTargetBooking(target);
                      }}
                      onRefresh={() => loadData(undefined, { silent: false })}
                    />
                  ))}
                </div>
              )}

              {hasMoreActiveBookings && (
                <div className="dashboard-preview-notice" role="status">
                  <span>
                    More active bookings available ({activeBookings.length} of{' '}
                    {counts.active} shown).
                  </span>
                  <Link to="/history" className="btn btn-outline btn-sm">
                    View all active bookings in Booking History &rarr;
                  </Link>
                </div>
              )}
            </section>

            <section className="section-block" aria-labelledby="vehicles-heading">
              <div className="section-header">
                <h2 id="vehicles-heading">My Vehicles ({savedVehicles.length})</h2>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={openAddVehicleModal}
                >
                  + Add Vehicle
                </button>
              </div>

              {savedVehicles.length === 0 ? (
                <EmptyState
                  title="No saved vehicles"
                  message="Save your vehicles for fast one-click booking autofill."
                  actionLabel="+ Add Vehicle"
                  onAction={openAddVehicleModal}
                />
              ) : (
                <div className="cards-stack">
                  {savedVehicles.map((vehicle) => (
                    <VehicleCard
                      key={vehicle.id}
                      vehicle={vehicle}
                      onEdit={openEditVehicleModal}
                      onDelete={(target) => {
                        setDeleteVehicleError('');
                        setDeleteTargetVehicle(target);
                      }}
                    />
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>

      <Modal
        isOpen={isVehicleModalOpen}
        title={editingVehicle ? 'Edit Vehicle' : 'Add Vehicle'}
        size="sm"
        errorMessage={vehicleModalError}
        closeDisabled={isSavingVehicle}
        onClose={handleCloseVehicleModal}
        footer={
          <>
            <button
              type="button"
              className="btn btn-outline"
              disabled={isSavingVehicle}
              onClick={handleCloseVehicleModal}
            >
              Cancel
            </button>
            <button
              type="submit"
              form="vehicle-form"
              className="btn btn-primary"
              disabled={isSavingVehicle}
            >
              {isSavingVehicle ? 'Saving...' : 'Save Vehicle'}
            </button>
          </>
        }
      >
        <form
          id="vehicle-form"
          className="stack-form"
          onSubmit={handleSaveVehicleSubmit}
          noValidate
        >
          <div className="form-group">
            <label htmlFor="vehicle-input-reg">Registration Number</label>
            <input
              type="text"
              id="vehicle-input-reg"
              name="registrationNumber"
              placeholder="e.g. MH12AB1234"
              maxLength={20}
              required
              disabled={isSavingVehicle}
              value={vehicleRegInput}
              aria-invalid={Boolean(vehicleErrors.registrationNumber)}
              aria-describedby={
                vehicleErrors.registrationNumber ? 'vehicle-reg-error' : undefined
              }
              onChange={(event) => {
                const val = event.target.value;
                setVehicleRegInput(val);
                setVehicleModalError('');
                if (vehicleErrors.registrationNumber) {
                  validateVehicleField(
                    'registrationNumber',
                    val,
                    vehicleTypeInput,
                    vehicleLabelInput
                  );
                }
              }}
              onBlur={() =>
                validateVehicleField(
                  'registrationNumber',
                  vehicleRegInput,
                  vehicleTypeInput,
                  vehicleLabelInput
                )
              }
            />
            {vehicleErrors.registrationNumber && (
              <p id="vehicle-reg-error" className="form-error" role="alert">
                {vehicleErrors.registrationNumber}
              </p>
            )}
          </div>

          <div className="form-group">
            <label htmlFor="vehicle-input-type">Vehicle Type</label>
            <select
              id="vehicle-input-type"
              name="type"
              required
              disabled={isSavingVehicle}
              value={vehicleTypeInput}
              aria-invalid={Boolean(vehicleErrors.type)}
              aria-describedby={
                vehicleErrors.type ? 'vehicle-type-error' : undefined
              }
              onChange={(event) => {
                const val = event.target.value;
                setVehicleTypeInput(val);
                setVehicleModalError('');
                validateVehicleField(
                  'type',
                  vehicleRegInput,
                  val,
                  vehicleLabelInput
                );
              }}
              onBlur={() =>
                validateVehicleField(
                  'type',
                  vehicleRegInput,
                  vehicleTypeInput,
                  vehicleLabelInput
                )
              }
            >
              <option value="car">Car</option>
              <option value="bike">Bike / 2-Wheeler</option>
              <option value="ev">Electric Vehicle (EV)</option>
            </select>
            {vehicleErrors.type && (
              <p id="vehicle-type-error" className="form-error" role="alert">
                {vehicleErrors.type}
              </p>
            )}
          </div>

          <div className="form-group">
            <label htmlFor="vehicle-input-label">Nickname (Optional)</label>
            <input
              type="text"
              id="vehicle-input-label"
              name="label"
              placeholder="e.g. My Daily Car"
              maxLength={50}
              disabled={isSavingVehicle}
              value={vehicleLabelInput}
              aria-invalid={Boolean(vehicleErrors.label)}
              aria-describedby={
                vehicleErrors.label ? 'vehicle-label-error' : undefined
              }
              onChange={(event) => {
                const val = event.target.value;
                setVehicleLabelInput(val);
                setVehicleModalError('');
                if (vehicleErrors.label) {
                  validateVehicleField(
                    'label',
                    vehicleRegInput,
                    vehicleTypeInput,
                    val
                  );
                }
              }}
              onBlur={() =>
                validateVehicleField(
                  'label',
                  vehicleRegInput,
                  vehicleTypeInput,
                  vehicleLabelInput
                )
              }
            />
            {vehicleErrors.label && (
              <p id="vehicle-label-error" className="form-error" role="alert">
                {vehicleErrors.label}
              </p>
            )}
          </div>
        </form>
      </Modal>

      <ConfirmModal
        isOpen={Boolean(deleteTargetVehicle)}
        title="Delete Saved Vehicle"
        message={
          deleteTargetVehicle
            ? `Remove ${deleteTargetVehicle.registrationNumber} from your saved vehicles?`
            : ''
        }
        confirmLabel="Delete Vehicle"
        confirmVariant="danger"
        isLoading={isDeletingVehicle}
        errorMessage={deleteVehicleError}
        onConfirm={handleConfirmDeleteVehicle}
        onCancel={() => {
          if (!isDeletingVehicle) setDeleteTargetVehicle(null);
        }}
      />

      <ConfirmModal
        isOpen={Boolean(cancelTargetBooking)}
        title="Cancel Booking"
        message={
          cancelTargetBooking
            ? `Are you sure you want to cancel your booking for slot ${cancelTargetBooking.slotCode || '—'}?`
            : ''
        }
        warningText="Cancelled reservations cannot be reinstated."
        confirmLabel="Cancel Booking"
        confirmVariant="danger"
        isLoading={Boolean(
          cancelTargetBooking && pendingCancelIds.has(cancelTargetBooking.id)
        )}
        errorMessage={cancelModalError}
        onConfirm={handleConfirmCancelBooking}
        onCancel={() => {
          if (
            !(cancelTargetBooking && pendingCancelIds.has(cancelTargetBooking.id))
          ) {
            setCancelTargetBooking(null);
          }
        }}
      />
    </>
  );
}

export default DashboardPage;
