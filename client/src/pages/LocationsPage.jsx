import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import EmptyState from '../components/common/EmptyState';
import ErrorState from '../components/common/ErrorState';
import LoadingSpinner from '../components/common/LoadingSpinner';
import Modal from '../components/common/Modal';
import Pagination from '../components/common/Pagination';
import StatusBadge from '../components/common/StatusBadge';
import LocationCard from '../components/locations/LocationCard';
import ParkingMap from '../components/locations/ParkingMap';
import { useDebounce } from '../hooks/useDebounce';
import locationService from '../services/locationService';

const SEARCH_PREFS_KEY = 'parkwise_search_pref';
const PAGE_SIZE = 10;

function readSavedPreferences() {
  try {
    if (typeof localStorage === 'undefined') return { city: '', area: '' };
    const raw = localStorage.getItem(SEARCH_PREFS_KEY);
    if (!raw) return { city: '', area: '' };
    const parsed = JSON.parse(raw);
    return {
      city: typeof parsed?.city === 'string' ? parsed.city : '',
      area: typeof parsed?.area === 'string' ? parsed.area : '',
    };
  } catch {
    return { city: '', area: '' };
  }
}

function LocationsPage({ fetchLocations }) {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [cityFilter, setCityFilter] = useState(() => readSavedPreferences().city);
  const [areaFilter, setAreaFilter] = useState(() => readSavedPreferences().area);
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedLocation, setSelectedLocation] = useState(null);
  const [detailLocation, setDetailLocation] = useState(null);
  const [locations, setLocations] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadTick, setReloadTick] = useState(0);

  const requestSeqRef = useRef(0);

  const debouncedSearch = useDebounce(searchQuery, 300);
  const debouncedCity = useDebounce(cityFilter, 300);
  const debouncedArea = useDebounce(areaFilter, 300);

  useEffect(() => {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(
        SEARCH_PREFS_KEY,
        JSON.stringify({
          city: cityFilter || '',
          area: areaFilter || '',
        })
      );
    } catch {
      // Ignore storage write errors
    }
  }, [cityFilter, areaFilter]);

  useEffect(() => {
    const loader = fetchLocations || locationService.getLocations;
    const seq = ++requestSeqRef.current;
    const controller = new AbortController();

    const load = async () => {
      setIsLoading(true);
      setError('');
      try {
        const res = await loader(
          {
            q: debouncedSearch.trim(),
            city: debouncedCity.trim(),
            area: debouncedArea.trim(),
            page: currentPage,
            limit: PAGE_SIZE,
          },
          { signal: controller.signal }
        );
        if (seq !== requestSeqRef.current || controller.signal.aborted) return;

        const rows = Array.isArray(res?.locations) ? res.locations : [];
        const total =
          typeof res?.total === 'number' && Number.isFinite(res.total)
            ? res.total
            : rows.length;
        setLocations(rows);
        setTotalCount(total);
      } catch (err) {
        if (
          seq !== requestSeqRef.current ||
          controller.signal.aborted ||
          err?.name === 'AbortError' ||
          err?.code === 'ERR_CANCELED'
        ) {
          return;
        }
        setError(err?.message || 'Unable to load parking locations.');
      } finally {
        if (seq === requestSeqRef.current && !controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    };

    load();

    return () => {
      controller.abort();
    };
  }, [
    debouncedSearch,
    debouncedCity,
    debouncedArea,
    currentPage,
    reloadTick,
    fetchLocations,
  ]);

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);

  const handleClearFilters = () => {
    setSearchQuery('');
    setCityFilter('');
    setAreaFilter('');
    setCurrentPage(1);
    setError('');
  };

  const handleFilterSubmit = (event) => {
    event.preventDefault();
    setSearchQuery((prev) => prev.trim());
    setCityFilter((prev) => prev.trim());
    setAreaFilter((prev) => prev.trim());
    setCurrentPage(1);
  };

  const handleRetry = () => {
    setError('');
    setReloadTick((prev) => prev + 1);
  };

  const handleOpenDetails = async (loc) => {
    setSelectedLocation(loc);
    setDetailLocation(loc);
    if (!loc?.id || fetchLocations) return;
    try {
      const res = await locationService.getLocationById(loc.id);
      if (res?.location) {
        setDetailLocation(res.location);
      }
    } catch {
      // Retain summary details in modal if background detail fetch fails
    }
  };

  const handleBookLocation = (loc) => {
    setDetailLocation(null);
    navigate(`/booking/${encodeURIComponent(loc.id)}`);
  };

  return (
    <>
      <div className="page-container px-4 py-6 sm:px-6 lg:py-8">
        <header className="page-header">
          <h1 className="page-title">Find Parking Locations</h1>
          <p className="page-subtitle">
            Search parking locations, check real-time slot availability, and browse
            locations on the interactive map.
          </p>
        </header>

        <section
          className="filters-section p-4 sm:p-5"
          aria-label="Location search and filters"
        >
          <form
            className="filters-form grid grid-cols-1 gap-3 sm:grid-cols-2 lg:flex lg:flex-wrap lg:items-end lg:gap-4"
            role="search"
            onSubmit={handleFilterSubmit}
            noValidate
          >
            <div className="filter-field filter-field--search">
              <label htmlFor="search-input">Search by location, city, or area</label>
              <input
                type="search"
                id="search-input"
                name="q"
                placeholder="Search by location, city, or area..."
                autoComplete="off"
                maxLength={100}
                value={searchQuery}
                onChange={(event) => {
                  setSearchQuery(event.target.value);
                  setCurrentPage(1);
                }}
                onBlur={() => setSearchQuery((prev) => prev.trim())}
              />
            </div>

            <div className="filter-field">
              <label htmlFor="filter-city">City</label>
              <input
                type="text"
                id="filter-city"
                name="city"
                placeholder="Filter by city..."
                autoComplete="off"
                maxLength={80}
                value={cityFilter}
                onChange={(event) => {
                  setCityFilter(event.target.value);
                  setCurrentPage(1);
                }}
                onBlur={() => setCityFilter((prev) => prev.trim())}
              />
            </div>

            <div className="filter-field">
              <label htmlFor="filter-area">Area</label>
              <input
                type="text"
                id="filter-area"
                name="area"
                placeholder="Filter by area..."
                autoComplete="off"
                maxLength={80}
                value={areaFilter}
                onChange={(event) => {
                  setAreaFilter(event.target.value);
                  setCurrentPage(1);
                }}
                onBlur={() => setAreaFilter((prev) => prev.trim())}
              />
            </div>

            <div className="filter-actions">
              <button
                type="button"
                className="btn btn-outline"
                onClick={handleClearFilters}
              >
                Clear Filters
              </button>
            </div>
          </form>
        </section>

        <div className="discovery-layout grid grid-cols-1 gap-6 lg:grid-cols-[1.25fr_0.75fr] lg:items-start">
          <section
            className="results-column min-w-0"
            aria-label="Search results and parking facilities"
          >
            <div className="results-summary-bar">
              <div className="results-count" aria-live="polite">
                {isLoading
                  ? 'Searching parking locations...'
                  : `${totalCount} parking location${totalCount === 1 ? '' : 's'} found`}
              </div>
              <small className="freshness-notice">
                Slot counts reflect last fetch
              </small>
            </div>

            {isLoading && <LoadingSpinner message="Searching parking locations..." />}

            {!isLoading && error && (
              <ErrorState
                title="Unable to Load Locations"
                message={error}
                retryLabel="Retry Search"
                onRetry={handleRetry}
              />
            )}

            {!isLoading && !error && locations.length === 0 && (
              <EmptyState
                title="No Locations Found"
                message="No parking facilities match your search criteria."
                actionLabel="Clear Filters"
                onAction={handleClearFilters}
              />
            )}

            {!isLoading && !error && locations.length > 0 && (
              <div
                className="cards-stack"
                role="region"
                aria-label="Parking facility cards"
              >
                {locations.map((loc) => (
                  <LocationCard
                    key={loc.id}
                    location={loc}
                    isSelected={selectedLocation?.id === loc.id}
                    onSelect={(item) => setSelectedLocation(item)}
                    onViewDetails={handleOpenDetails}
                    onBook={handleBookLocation}
                  />
                ))}
              </div>
            )}

            <Pagination
              page={safePage}
              totalPages={totalPages}
              ariaLabel="Search results pagination"
              onPageChange={setCurrentPage}
            />
          </section>

          <aside className="map-column min-w-0" aria-label="Interactive map view">
            <ParkingMap
              locations={locations}
              selectedLocationId={selectedLocation?.id || ''}
              onSelectLocation={(loc) => setSelectedLocation(loc)}
            />
          </aside>
        </div>
      </div>

      <Modal
        isOpen={Boolean(detailLocation)}
        title={detailLocation?.name || 'Facility Details'}
        subtitle={
          detailLocation
            ? [detailLocation.area, detailLocation.city].filter(Boolean).join(', ')
            : ''
        }
        onClose={() => setDetailLocation(null)}
        footer={
          detailLocation && (
            <>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => setDetailLocation(null)}
              >
                Close
              </button>
              {detailLocation.status === 'active' && (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => handleBookLocation(detailLocation)}
                >
                  View Slots
                </button>
              )}
            </>
          )
        }
      >
        {detailLocation && (
          <div className="detail-stack">
            <div className="card-badges">
              {detailLocation.category && (
                <span className="category-badge">{detailLocation.category}</span>
              )}
              <StatusBadge status={detailLocation.status} />
            </div>

            {detailLocation.status === 'closed' && (
              <div className="status-alert status-alert--closed" role="status">
                <strong>Facility Temporarily Closed:</strong>{' '}
                {detailLocation.unavailableReason ||
                  'Booking is currently unavailable for this location.'}
              </div>
            )}

            <p>{detailLocation.address || 'Address not listed'}</p>
            <p className="detail-muted">
              Available Slots: {detailLocation.availableSlots ?? 0} /{' '}
              {detailLocation.totalSlots ?? 0}
            </p>
            {Array.isArray(detailLocation.facilities) &&
              detailLocation.facilities.length > 0 && (
                <div className="facilities-tags">
                  {detailLocation.facilities.map((facility) => (
                    <span key={facility} className="facility-tag">
                      {facility}
                    </span>
                  ))}
                </div>
              )}
          </div>
        )}
      </Modal>
    </>
  );
}

export default LocationsPage;
