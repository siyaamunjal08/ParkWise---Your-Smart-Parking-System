import { formatPaiseToRupees } from '../../utils/formatters';

function RecommendationCard({ recommendation, isSelected = false, onSelect }) {
  if (!recommendation) return null;

  const {
    code,
    zone,
    reason,
    pricePerHourPaise = 0,
  } = recommendation;

  const formattedPrice = formatPaiseToRupees(pricePerHourPaise);
  const cardClass = isSelected ? 'rec-card rec-card--selected' : 'rec-card';

  const handleSelect = () => {
    onSelect?.(recommendation);
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onSelect?.(recommendation);
    }
  };

  return (
    <article
      className={`${cardClass} min-w-0 p-4 sm:p-5`}
      tabIndex={0}
      role="button"
      aria-label={`Select recommended slot ${code}`}
      aria-pressed={isSelected}
      onClick={handleSelect}
      onKeyDown={handleKeyDown}
    >
      <div className="rec-card__header">
        <h3 className="rec-card__code">{code}</h3>
        <span className="category-badge">Zone {zone || '—'}</span>
      </div>
      <p className="rec-card__reason">{reason || `${formattedPrice}/hr`}</p>
      <p className="rec-card__price">{formattedPrice} / hour</p>
    </article>
  );
}

export default RecommendationCard;
