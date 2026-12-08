function LoadingSpinner({ message = 'Loading...', fullPage = false, className = '' }) {
  const containerClass = [
    fullPage ? 'auth-loading-gate' : 'loading-state',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={containerClass} role="status" aria-live="polite">
      <span className="spinner" aria-hidden="true" />
      {message && <p>{message}</p>}
    </div>
  );
}

export default LoadingSpinner;
