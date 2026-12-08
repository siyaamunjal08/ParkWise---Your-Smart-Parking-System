import StatusBadge from '../common/StatusBadge';
import {
  formatDateTime,
  formatDuration,
  formatPaiseToRupees,
  formatTime,
  getVehicleTypeLabel,
} from '../../utils/formatters';

function BookingCard({
  booking,
  remainingText = '',
  isCancelling = false,
  isConfirmedCancelled = false,
  onCancel,
  onRefresh,
}) {
  if (!booking) return null;

  const {
    id,
    locationName = 'Parking Facility',
    slotCode = '—',
    status = 'active',
    vehicle,
    durationHours,
    startTime,
    endTime,
    createdAt,
    totalPaise = 0,
  } = booking;

  const isActive = status === 'active';
  const vehicleType = vehicle?.type || 'car';
  const vehicleReg = vehicle?.registrationNumber || '—';

  return (
    <article
      className="booking-card flex min-w-0 flex-col justify-between gap-4 p-4 sm:flex-row sm:items-start sm:p-5"
      data-status={status}
      data-id={id}
    >
      <div className="booking-card__info min-w-0 flex-1">
        <div className="booking-card__header-row">
          <div className="booking-card__location">{locationName}</div>
          {createdAt && (
            <span className="booking-card__date">{formatDateTime(createdAt)}</span>
          )}
        </div>

        <p className="booking-card__slot">Slot {slotCode}</p>

        <div className="booking-card__meta">
          <span>
            {getVehicleTypeLabel(vehicleType)}: <strong>{vehicleReg}</strong>
          </span>
          <span>Duration: {formatDuration(durationHours)}</span>
          <span>From: {formatTime(startTime)}</span>
          <span>Until: {formatTime(endTime)}</span>
        </div>

        {isActive && remainingText && (
          <div
            className="booking-card__countdown"
            data-countdown-end={endTime || ''}
            aria-live="polite"
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="10" />
              <polyline points="12 6 12 12 16 14" />
            </svg>
            <span className="countdown-text">{remainingText}</span>
          </div>
        )}

        <p className="booking-card__cost">{formatPaiseToRupees(totalPaise)}</p>
      </div>

      <div className="booking-card__actions flex flex-row flex-wrap items-center justify-between gap-2 sm:flex-col sm:items-end sm:justify-start">
        <StatusBadge status={status} />

        {isActive && isConfirmedCancelled && onRefresh && (
          <button
            type="button"
            className="btn btn-outline btn-sm"
            aria-label="Refresh active bookings list"
            onClick={(event) => {
              event.stopPropagation();
              onRefresh();
            }}
          >
            Refresh List
          </button>
        )}

        {isActive && !isConfirmedCancelled && onCancel && (
          <button
            type="button"
            className="btn btn-danger btn-sm btn-cancel"
            disabled={isCancelling}
            aria-label={`Cancel booking for slot ${slotCode}`}
            onClick={(event) => {
              event.stopPropagation();
              onCancel(booking);
            }}
          >
            {isCancelling ? 'Cancelling…' : 'Cancel'}
          </button>
        )}
      </div>
    </article>
  );
}

export default BookingCard;
