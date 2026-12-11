import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

const ToastContext = createContext(null);

const ALLOWED_TYPES = new Set(['info', 'success', 'error', 'warning']);
const DEFAULT_DURATION_MS = 3500;
const HIDE_ANIMATION_MS = 250;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const nextIdRef = useRef(0);
  const timersRef = useRef(new Map());

  const clearToastTimers = useCallback((id) => {
    const entry = timersRef.current.get(id);
    if (!entry) return;
    if (entry.hideTimer) clearTimeout(entry.hideTimer);
    if (entry.removeTimer) clearTimeout(entry.removeTimer);
    timersRef.current.delete(id);
  }, []);

  useEffect(() => {
    const timersMap = timersRef.current;
    return () => {
      timersMap.forEach((entry) => {
        if (entry.hideTimer) clearTimeout(entry.hideTimer);
        if (entry.removeTimer) clearTimeout(entry.removeTimer);
      });
      timersMap.clear();
    };
  }, []);

  const dismissToast = useCallback(
    (id) => {
      clearToastTimers(id);
      setToasts((prev) =>
        prev.map((toast) =>
          toast.id === id ? { ...toast, hiding: true } : toast
        )
      );
      const removeTimer = setTimeout(() => {
        setToasts((prev) => prev.filter((toast) => toast.id !== id));
        timersRef.current.delete(id);
      }, HIDE_ANIMATION_MS);
      timersRef.current.set(id, { hideTimer: null, removeTimer });
    },
    [clearToastTimers]
  );

  const showToast = useCallback(
    (message, type = 'info', duration = DEFAULT_DURATION_MS) => {
      const text = typeof message === 'string' ? message.trim() : String(message || '').trim();
      if (!text) return null;

      const safeType = ALLOWED_TYPES.has(type) ? type : 'info';
      const id = `toast-${Date.now()}-${++nextIdRef.current}`;

      setToasts((prev) => [...prev.slice(-4), { id, message: text, type: safeType, hiding: false }]);

      if (Number.isFinite(duration) && duration > 0) {
        const hideTimer = setTimeout(() => {
          dismissToast(id);
        }, duration);
        timersRef.current.set(id, { hideTimer, removeTimer: null });
      }

      return id;
    },
    [dismissToast]
  );

  const clearToasts = useCallback(() => {
    timersRef.current.forEach((entry) => {
      if (entry.hideTimer) clearTimeout(entry.hideTimer);
      if (entry.removeTimer) clearTimeout(entry.removeTimer);
    });
    timersRef.current.clear();
    setToasts([]);
  }, []);

  const value = useMemo(
    () => ({
      toasts,
      showToast,
      dismissToast,
      clearToasts,
    }),
    [toasts, showToast, dismissToast, clearToasts]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div id="toast-container" aria-live="polite" aria-atomic="false">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role="status"
            className={`toast toast--${toast.type} ${toast.hiding ? 'toast--hiding' : 'toast--visible'}`}
          >
            <span className="toast-message">{toast.message}</span>
            <button
              type="button"
              className="toast-dismiss"
              aria-label="Dismiss notification"
              onClick={() => dismissToast(toast.id)}
            >
              ×
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

// oxlint-disable-next-line react/only-export-components
export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider.');
  }
  return context;
}

export default ToastContext;
