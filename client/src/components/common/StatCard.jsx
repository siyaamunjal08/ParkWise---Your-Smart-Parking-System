function StatCard({ value, label, valueId, labelId }) {
  return (
    <article
      className="stat-card flex min-w-0 flex-col items-center justify-center p-5 sm:p-6"
      aria-labelledby={labelId}
    >
      <h3 id={valueId} aria-live="polite" aria-atomic="true">
        {value}
      </h3>
      <p id={labelId}>{label}</p>
    </article>
  );
}

export default StatCard;
