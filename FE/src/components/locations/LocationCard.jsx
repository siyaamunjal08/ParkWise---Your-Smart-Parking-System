import StatusBadge from '../common/StatusBadge';

function hasValidCoordinates(latitude, longitude) {
  if (latitude === null || latitude === undefined || latitude === '') return false;
  if (longitude === null || longitude === undefined || longitude === '') return false;
  const lat = Number(latitude);
  const lng = Number(longitude);
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

function LocationCard({
  location,
  isSelected = false,
  onSelect,
  onViewDetails,
  onBook,
}) {
  if (!location) return null;

  const {
    id,
    name = 'Unnamed Facility',
    category,
    status = 'active',
    address,
    area,
    city,
    facilities = [],
    availableSlots = 0,
    totalSlots = 0,
    unavailableReason,
    latitude,
    longitude,
  } = location;

  const isClosed = status === 'closed';
  const isActive = status === 'active';
  const cityAreaText = [area, city].filter(Boolean).join(', ') || 'Location unspecified';
  const visibleFacilities = Array.isArray(facilities) ? facilities.slice(0, 4) : [];
  const remainingCount = Array.isArray(facilities) && facilities.length > 4 ? facilities.length - 4 : 0;
  const canShowMap = hasValidCoordinates(latitude, longitude);

  const cardClasses = [
    'location-card',
    isClosed ? 'is-closed' : '',
    isSelected ? 'is-selected' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const handleCardClick = () => {
    onSelect?.(location);
  };

  const handleCardKeyDown = (event) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onSelect?.(location);
    }
  };

  return (
    <article
      className={`${cardClasses} min-w-0 p-4 sm:p-5`}
      data-id={id}
      tabIndex={onSelect ? 0 : undefined}
      aria-label={`Parking facility ${name}`}
      onClick={onSelect ? handleCardClick : undefined}
      onKeyDown={onSelect ? handleCardKeyDown : undefined}
    >
      <div className="card-header flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="card-title-group min-w-0">
          <h2 className="card-title break-words">{name}</h2>
          <div className="card-badges">
            {category && <span className="category-badge">{category}</span>}
            <StatusBadge status={status} />
          </div>
        </div>

        <div className="card-actions location-card-actions shrink-0">
          {onViewDetails && (
            <button
              type="button"
              className="btn btn-outline btn-sm"
              aria-label={`View details for ${name}`}
              onClick={(event) => {
                event.stopPropagation();
                onViewDetails(location);
              }}
            >
              View Details
            </button>
          )}
          {isActive && onBook && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              aria-label={`View slots for ${name}`}
              onClick={(event) => {
                event.stopPropagation();
                onBook(location);
              }}
            >
              View Slots
            </button>
          )}
        </div>
      </div>

      <p className="card-address">{address || 'Address not listed'}</p>
      <p className="card-area-city">{cityAreaText}</p>

      {visibleFacilities.length > 0 && (
        <div className="facilities-tags">
          {visibleFacilities.map((facility) => (
            <span key={facility} className="facility-tag">
              {facility}
            </span>
          ))}
          {remainingCount > 0 && (
            <span className="facility-tag">+{remainingCount} more</span>
          )}
        </div>
      )}

      <div className="card-slots-row flex flex-wrap items-center justify-between gap-3">
        <div className="slot-count-badge">
          {isClosed ? (
            <span className="closed-notice">
              {unavailableReason || 'Facility temporarily closed; booking unavailable.'}
            </span>
          ) : (
            <>
              <span className="slot-count-num">{availableSlots}</span>
              <span> available of {totalSlots} slots</span>
            </>
          )}
        </div>

        {canShowMap && onSelect && (
          <button
            type="button"
            className="btn btn-outline btn-sm"
            aria-label={`Locate ${name} on map`}
            onClick={(event) => {
              event.stopPropagation();
              onSelect(location, { panMap: true });
            }}
          >
            Map
          </button>
        )}
      </div>
    </article>
  );
}

export default LocationCard;
