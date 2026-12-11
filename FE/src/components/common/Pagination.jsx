function Pagination({
  page = 1,
  totalPages = 1,
  onPageChange,
  showWhenSinglePage = false,
  ariaLabel = 'Pagination',
  className = '',
}) {
  if (totalPages <= 1 && !showWhenSinglePage) {
    return null;
  }

  const classes = ['pagination-bar', className].filter(Boolean).join(' ');

  return (
    <nav className={classes} aria-label={ariaLabel}>
      <button
        type="button"
        className="btn btn-outline btn-sm"
        disabled={page <= 1}
        aria-label="Previous page"
        onClick={() => onPageChange?.(page - 1)}
      >
        &larr; Previous
      </button>

      <span className="pagination-info" aria-live="polite">
        Page {page} of {totalPages}
      </span>

      <button
        type="button"
        className="btn btn-outline btn-sm"
        disabled={page >= totalPages}
        aria-label="Next page"
        onClick={() => onPageChange?.(page + 1)}
      >
        Next &rarr;
      </button>
    </nav>
  );
}

export default Pagination;
