function ErrorState({
  title = 'Unable to load data',
  message = 'An unexpected error occurred. Please try again.',
  onRetry,
  retryLabel = 'Try Again',
  className = '',
}) {
  const classes = ['tab-error-state', className].filter(Boolean).join(' ');

  return (
    <div className={classes} role="alert">
      {title && <h3 className="state-title">{title}</h3>}
      <p>{message}</p>
      {onRetry && (
        <button type="button" className="btn btn-outline btn-sm" onClick={onRetry}>
          {retryLabel}
        </button>
      )}
    </div>
  );
}

export default ErrorState;
