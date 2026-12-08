import Modal from './Modal';

function ConfirmModal({
  isOpen,
  title = 'Confirm Action',
  message,
  warningText,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  confirmVariant = 'primary',
  isLoading = false,
  errorMessage = '',
  onConfirm,
  onCancel,
}) {
  const confirmBtnClass =
    confirmVariant === 'danger' ? 'btn btn-danger' : 'btn btn-primary';

  return (
    <Modal
      isOpen={isOpen}
      title={title}
      size="sm"
      errorMessage={errorMessage}
      closeDisabled={isLoading}
      onClose={onCancel}
      footer={
        <>
          <button
            type="button"
            className="btn btn-outline"
            disabled={isLoading}
            onClick={onCancel}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className={confirmBtnClass}
            disabled={isLoading}
            onClick={onConfirm}
          >
            {isLoading ? 'Processing...' : confirmLabel}
          </button>
        </>
      }
    >
      {message && <p className="confirm-message-text">{message}</p>}
      {warningText && <p className="confirm-warning-box">{warningText}</p>}
    </Modal>
  );
}

export default ConfirmModal;
