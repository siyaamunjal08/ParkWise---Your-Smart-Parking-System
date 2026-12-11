function EmptyState({
  title = 'Nothing to show yet',
  message,
  icon,
  actionLabel,
  onAction,
  className = '',
}) {
  const classes = ['tab-empty-state', className].filter(Boolean).join(' ');

  return (
    <div className={classes}>
      {icon && (
        <div className="empty-icon" aria-hidden="true">
          {icon}
        </div>
      )}
      {title && <h3 className="state-title">{title}</h3>}
      {message && <p>{message}</p>}
      {actionLabel && onAction && (
        <div className="empty-state-action">
          <button type="button" className="btn btn-primary btn-sm" onClick={onAction}>
            {actionLabel}
          </button>
        </div>
      )}
    </div>
  );
}

export default EmptyState;
