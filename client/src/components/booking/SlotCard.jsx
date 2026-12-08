import { formatPaiseToRupees } from '../../utils/formatters';

function SlotCard({
  slot,
  isSelected = false,
  isCompatible = true,
  isLocationClosed = false,
  onSelect,
}) {
  if (!slot) return null;

  const {
    id,
    code,
    zone,
    vehicleType = 'car',
    pricePerHourPaise = 0,
    available = false,
  } = slot;

  const isSelectable = Boolean(available) && isCompatible && !isLocationClosed;

  let stateClass = 'slot-card--available';
  let statusLabel = 'Available';

  if (isSelected) {
    stateClass = 'slot-card--selected';
    statusLabel = 'Selected';
  } else if (!available) {
    stateClass = 'slot-card--occupied';
    statusLabel = 'Occupied';
  } else if (isLocationClosed) {
    stateClass = 'slot-card--incompatible';
    statusLabel = 'Closed';
  } else if (!isCompatible) {
    stateClass = 'slot-card--incompatible';
    statusLabel = 'Incompatible';
  }

  const formattedPrice = formatPaiseToRupees(pricePerHourPaise);
  const ariaLabel = isSelectable
    ? `Slot ${code}, Zone ${zone || '—'}, ${formattedPrice} per hour. Available.`
    : `Slot ${code}, Zone ${zone || '—'}. ${statusLabel}.`;

  const handleClick = () => {
    if (isSelectable) {
      onSelect?.(slot);
    }
  };

  const handleKeyDown = (event) => {
    if (!isSelectable) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onSelect?.(slot);
    }
  };

  return (
    <div
      className={`slot-card ${stateClass} min-w-0 p-3 sm:p-3.5`}
      role="listitem"
      data-slot-id={id}
      data-zone={zone || ''}
      tabIndex={isSelectable ? 0 : -1}
      aria-disabled={!isSelectable || undefined}
      aria-label={ariaLabel}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
    >
      <p className="slot-card__code">{code}</p>
      <p className="slot-card__type">{String(vehicleType).toUpperCase()}</p>
      <p className="slot-card__price">{formattedPrice}/h</p>
      <span className="slot-card__status">{statusLabel}</span>
    </div>
  );
}

export default SlotCard;
