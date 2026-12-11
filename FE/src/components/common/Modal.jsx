const SIZE_CLASS_MAP = {
  sm: 'modal-dialog-sm',
  md: '',
  lg: 'modal-dialog-lg',
};

function Modal({
  isOpen,
  title,
  subtitle,
  size = 'md',
  errorMessage = '',
  closeDisabled = false,
  onClose,
  footer,
  children,
}) {
  if (!isOpen) {
    return null;
  }

  const sizeClass = SIZE_CLASS_MAP[size] || '';
  const dialogClasses = ['modal-dialog', sizeClass].filter(Boolean).join(' ');

  const handleBackdropClick = (event) => {
    if (!closeDisabled && event.target === event.currentTarget) {
      onClose?.();
    }
  };

  return (
    <div
      className="modal-backdrop fixed inset-0 z-[1000] flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby={title ? 'modal-dialog-title' : undefined}
      onClick={handleBackdropClick}
    >
      <div className={`${dialogClasses} w-full max-h-[92vh] sm:max-h-[90vh]`}>
        <div className="modal-content min-w-0">
          <div className="modal-header flex items-start justify-between gap-3 px-4 py-3 sm:px-5 sm:py-4">
            <div className="min-w-0">
              {title && (
                <h2 id="modal-dialog-title" className="modal-title break-words">
                  {title}
                </h2>
              )}
              {subtitle && <p className="modal-subtitle break-words">{subtitle}</p>}
            </div>

            {onClose && (
              <button
                type="button"
                className="modal-close-btn shrink-0"
                aria-label="Close modal"
                disabled={closeDisabled}
                onClick={onClose}
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            )}
          </div>

          {errorMessage && (
            <div className="modal-error-banner" role="alert">
              {errorMessage}
            </div>
          )}

          <div className="modal-body modal-scroll-body px-4 py-4 sm:px-5 sm:py-5">{children}</div>

          {footer && (
            <div className="modal-footer flex flex-col-reverse gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-end sm:gap-3 sm:px-5 sm:py-4">
              {footer}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default Modal;
