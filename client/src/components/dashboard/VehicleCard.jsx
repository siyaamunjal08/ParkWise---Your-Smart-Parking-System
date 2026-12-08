function VehicleCard({ vehicle, onEdit, onDelete }) {
  if (!vehicle) return null;

  const {
    id,
    type = 'car',
    registrationNumber = '—',
    label,
  } = vehicle;

  const normalizedType = String(type).trim().toLowerCase();
  const displayLabel = label || `${normalizedType.toUpperCase()} Vehicle`;

  return (
    <article
      className="vehicle-card flex min-w-0 flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
      data-vehicle-id={id}
    >
      <div className={`vehicle-card__type vehicle-card__type--${normalizedType} shrink-0`}>
        {normalizedType.toUpperCase()}
      </div>

      <div className="vehicle-card__info min-w-0 flex-1">
        <p className="vehicle-card__reg break-words">{registrationNumber}</p>
        <p className="vehicle-card__label truncate">{displayLabel}</p>
      </div>

      <div className="vehicle-card__actions flex shrink-0 flex-wrap gap-2">
        {onEdit && (
          <button
            type="button"
            className="btn btn-outline btn-sm"
            aria-label={`Edit vehicle ${registrationNumber}`}
            onClick={() => onEdit(vehicle)}
          >
            Edit
          </button>
        )}
        {onDelete && (
          <button
            type="button"
            className="btn btn-danger btn-sm"
            aria-label={`Delete vehicle ${registrationNumber}`}
            onClick={() => onDelete(vehicle)}
          >
            Delete
          </button>
        )}
      </div>
    </article>
  );
}

export default VehicleCard;
