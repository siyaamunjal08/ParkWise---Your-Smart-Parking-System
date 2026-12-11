import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ConfirmModal from '../components/common/ConfirmModal';
import EmptyState from '../components/common/EmptyState';
import ErrorState from '../components/common/ErrorState';
import LoadingSpinner from '../components/common/LoadingSpinner';
import Pagination from '../components/common/Pagination';
import BookingCard from '../components/dashboard/BookingCard';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useCountdown } from '../hooks/useCountdown';
import { useDebounce } from '../hooks/useDebounce';
import bookingService from '../services/bookingService';

const STATUS_TABS = [
  { id: 'all', label: 'All', countKey: 'total' },
  { id: 'active', label: 'Active', countKey: 'active' },
  { id: 'completed', label: 'Completed', countKey: 'completed' },
  { id: 'cancelled', label: 'Cancelled', countKey: 'cancelled' },
];

const PAGE_SIZE = 10;
const HISTORY_POLL_MS = 30000;

function HistoryPage({ fetchHistoryData }) {
  const navigate = useNavigate();
  const { isAuthenticated, authLoading, logout } = useAuth();
  const { showToast } = useToast();

  const shouldUseLiveApi = !fetchHistoryData;

  const [activeStatusTab, setActiveStatusTab] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOrder, setSortOrder] = useState('newest');
  const [currentPage, setCurrentPage] = useState(1);
  const [bookings, setBookings] = useState([]);
  const [totalRecords, setTotalRecords] = useState(0);
  const [counts, setCounts] = useState({
    total: 0,
    active: 0,
    completed: 0,
    cancelled: 0,
  });
  const [serverClockOffsetMs, setServerClockOffsetMs] = useState(0);
  const [isLoading, setIsLoading] = useState(Boolean(shouldUseLiveApi));
  const [loadError, setLoadError] = useState('');
  const [reloadTick, setReloadTick] = useState(0);

  const [cancelTargetBooking, setCancelTargetBooking] = useState(null);
  const [pendingCancelIds, setPendingCancelIds] = useState(() => new Set());
  const [confirmedCancelIds, setConfirmedCancelIds] = useState(() => new Set());
  const [cancelModalError, setCancelModalError] = useState('');

  const requestSeqRef = useRef(0);
  const debouncedSearch = useDebounce(searchQuery, 300);

  useEffect(() => {
    if (shouldUseLiveApi && !authLoading && !isAuthenticated) {
      navigate('/login?returnUrl=%2Fhistory', { replace: true });
    }
  }, [shouldUseLiveApi, authLoading, isAuthenticated, navigate]);

  const loadHistory = useCallback(
    async (signal, { silent = false, rethrow = false } = {}) => {
      if (shouldUseLiveApi && (!isAuthenticated || authLoading)) return;
      const seq = ++requestSeqRef.current;

      if (!silent) {
        setIsLoading(true);
        setLoadError('');
      }

      try {
        const loader = fetchHistoryData || bookingService.getMyBookings;
        const res = await loader(
          {
            status: activeStatusTab === 'all' ? '' : activeStatusTab,
            search: debouncedSearch.trim(),
            sort: sortOrder,
            page: currentPage,
            limit: PAGE_SIZE,
          },
          { signal }
        );
        if (seq !== requestSeqRef.current || signal?.aborted) return;

        if (res?.serverTime) {
          const offset = new Date(res.serverTime).getTime() - Date.now();
          if (Number.isFinite(offset)) setServerClockOffsetMs(offset);
        }

        const rows = Array.isArray(res?.bookings) ? res.bookings : [];
        const total =
          typeof res?.total === 'number' && Number.isFinite(res.total)
            ? res.total
            : rows.length;
        setBookings(rows);
        setTotalRecords(total);

        if (res?.counts) {
          setCounts({
            total: Number(res.counts.total) || 0,
            active: Number(res.counts.active) || 0,
            completed: Number(res.counts.completed) || 0,
            cancelled: Number(res.counts.cancelled) || 0,
          });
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
          navigate('/login?returnUrl=%2Fhistory', { replace: true });
          return;
        }

        if (!silent) {
          setLoadError(err?.message || 'Failed to retrieve booking history.');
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
      fetchHistoryData,
      activeStatusTab,
      debouncedSearch,
      sortOrder,
      currentPage,
      logout,
      navigate,
    ]
  );

  useEffect(() => {
    if (shouldUseLiveApi && (authLoading || !isAuthenticated)) return undefined;

    const controller = new AbortController();
    const runInitialLoad = async () => {
      await loadHistory(controller.signal, { silent: false });
    };
    runInitialLoad();

    return () => {
      controller.abort();
    };
  }, [shouldUseLiveApi, authLoading, isAuthenticated, reloadTick, loadHistory]);

  useEffect(() => {
    if (shouldUseLiveApi && (authLoading || !isAuthenticated)) return undefined;

    let activeController = null;
    const poll = () => {
      if (typeof document !== 'undefined' && document.hidden) return;
      activeController?.abort();
      activeController = new AbortController();
      loadHistory(activeController.signal, { silent: true });
    };

    const intervalId = setInterval(poll, HISTORY_POLL_MS);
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
  }, [shouldUseLiveApi, authLoading, isAuthenticated, loadHistory]);

  const totalPages = Math.max(1, Math.ceil(totalRecords / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);

  const handleZeroCrossing = useCallback(() => {
    loadHistory(undefined, { silent: true });
  }, [loadHistory]);

  const { getRemainingText } = useCountdown(bookings, {
    serverClockOffsetMs,
    enabled: bookings.some((b) => b.status === 'active'),
    onZeroCrossing: handleZeroCrossing,
    cooldownMs: 8000,
  });

  const handleFilterSubmit = (event) => {
    event.preventDefault();
    setSearchQuery((prev) => prev.trim());
    setCurrentPage(1);
  };

  const handleConfirmCancel = async () => {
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
        await loadHistory(undefined, { silent: true, rethrow: true });
      } catch {
        // Keep Refresh List recovery control on card when follow-up GET fails
      }
    } catch (err) {
      if (err?.status === 401) {
        logout();
        navigate('/login?returnUrl=%2Fhistory', { replace: true });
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
        <header className="page-header">
          <h1 className="page-title">Booking History</h1>
          <p className="page-subtitle">
            View, search, and manage all your parking reservations.
          </p>
        </header>

        <section
          className="filters-section p-4 sm:p-5"
          aria-label="Search and sort booking history"
        >
          <form
            className="filters-form grid grid-cols-1 gap-3 sm:grid-cols-2 lg:flex lg:flex-wrap lg:items-end lg:gap-4"
            role="search"
            onSubmit={handleFilterSubmit}
            noValidate
          >
            <div className="filter-field filter-field--search">
              <label htmlFor="history-search-input">Search bookings</label>
              <input
                type="search"
                id="history-search-input"
                name="historySearch"
                placeholder="Search by slot, vehicle number, location..."
                maxLength={50}
                value={searchQuery}
                onChange={(event) => {
                  setSearchQuery(event.target.value);
                  setCurrentPage(1);
                }}
                onBlur={() => setSearchQuery((prev) => prev.trim())}
              />
            </div>

            <div className="filter-field">
              <label htmlFor="history-sort-select">Sort by</label>
              <select
                id="history-sort-select"
                name="historySort"
                value={sortOrder}
                onChange={(event) => {
                  setSortOrder(event.target.value);
                  setCurrentPage(1);
                }}
              >
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
                <option value="cost-high">Highest Cost</option>
                <option value="cost-low">Lowest Cost</option>
                <option value="duration-high">Longest Duration</option>
              </select>
            </div>
          </form>
        </section>

        <div
          className="tabs-row"
          role="group"
          aria-label="Filter bookings by status"
        >
          {STATUS_TABS.map((tab) => {
            const isSelected = activeStatusTab === tab.id;
            const badgeCount = counts[tab.countKey] ?? 0;
            return (
              <button
                key={tab.id}
                type="button"
                className={isSelected ? 'tab-btn tab-btn--active' : 'tab-btn'}
                aria-pressed={isSelected}
                onClick={() => {
                  setActiveStatusTab(tab.id);
                  setCurrentPage(1);
                }}
              >
                {tab.label} ({badgeCount})
              </button>
            );
          })}
        </div>

        <section className="section-block" aria-labelledby="history-list-heading">
          <div className="results-summary-bar">
            <h2 id="history-list-heading" className="sr-only">
              Your Booking Records
            </h2>
            <span className="results-count" aria-live="polite">
              {isLoading
                ? 'Loading booking history...'
                : `${totalRecords} booking record${totalRecords === 1 ? '' : 's'} matching view`}
            </span>
          </div>

          {isLoading ? (
            <LoadingSpinner message="Loading booking history..." />
          ) : loadError ? (
            <ErrorState
              title="Unable to Load Booking History"
              message={loadError}
              retryLabel="Retry History"
              onRetry={() => setReloadTick((prev) => prev + 1)}
            />
          ) : bookings.length === 0 ? (
            <EmptyState
              title="No bookings found"
              message={
                searchQuery.trim() || activeStatusTab !== 'all'
                  ? 'No bookings match your current filter or search.'
                  : 'Your parking history will appear here once you make your first booking.'
              }
              actionLabel={
                searchQuery.trim() || activeStatusTab !== 'all'
                  ? 'Reset Filters'
                  : 'Find Parking'
              }
              onAction={() => {
                if (searchQuery.trim() || activeStatusTab !== 'all') {
                  setActiveStatusTab('all');
                  setSearchQuery('');
                  setSortOrder('newest');
                  setCurrentPage(1);
                } else {
                  navigate('/locations');
                }
              }}
            />
          ) : (
            <div className="cards-stack">
              {bookings.map((booking) => (
                <BookingCard
                  key={booking.id}
                  booking={booking}
                  remainingText={
                    booking.status === 'active'
                      ? getRemainingText(booking.endTime)
                      : ''
                  }
                  isCancelling={pendingCancelIds.has(booking.id)}
                  isConfirmedCancelled={confirmedCancelIds.has(booking.id)}
                  onCancel={
                    booking.status === 'active'
                      ? (target) => {
                          setCancelModalError('');
                          setCancelTargetBooking(target);
                        }
                      : undefined
                  }
                  onRefresh={() => loadHistory(undefined, { silent: false })}
                />
              ))}
            </div>
          )}

          <Pagination
            page={safePage}
            totalPages={totalPages}
            ariaLabel="Booking history pagination"
            onPageChange={setCurrentPage}
          />
        </section>
      </div>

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
        onConfirm={handleConfirmCancel}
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

export default HistoryPage;
