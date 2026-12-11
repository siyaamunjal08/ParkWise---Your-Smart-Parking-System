import {
  Link,
  Navigate,
  Outlet,
  useLocation,
  useSearchParams,
} from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { getSafeReturnUrl } from '../../utils/returnUrl';
import ErrorState from '../common/ErrorState';
import LoadingSpinner from '../common/LoadingSpinner';

export function ProtectedRoute() {
  const location = useLocation();
  const { isAuthenticated, authLoading, networkError, refreshSession } = useAuth();

  if (authLoading) {
    return (
      <div className="page-container px-4 py-8 sm:px-6">
        <LoadingSpinner message="Verifying your session..." />
      </div>
    );
  }

  if (!isAuthenticated && networkError) {
    return (
      <div className="page-container px-4 py-8 sm:px-6">
        <ErrorState
          title="Connection Issue"
          message={`${networkError} Your session was preserved.`}
          retryLabel="Retry Verification"
          onRetry={() => refreshSession()}
        />
      </div>
    );
  }

  if (!isAuthenticated) {
    const rawTarget = `${location.pathname}${location.search}`;
    const safeReturn = getSafeReturnUrl(rawTarget, '/dashboard');
    return (
      <Navigate
        to={`/login?returnUrl=${encodeURIComponent(safeReturn)}`}
        replace
      />
    );
  }

  return <Outlet />;
}

export function AdminRoute() {
  const {
    isAuthenticated,
    isAdmin,
    forbidden,
    authLoading,
    networkError,
    refreshSession,
  } = useAuth();

  if (authLoading) {
    return (
      <div className="page-container px-4 py-8 sm:px-6">
        <LoadingSpinner message="Verifying administrator credentials..." />
      </div>
    );
  }

  if (!isAuthenticated && networkError) {
    return (
      <div className="page-container px-4 py-8 sm:px-6">
        <ErrorState
          title="Connection Issue"
          message={`${networkError} Your session was preserved.`}
          retryLabel="Retry Verification"
          onRetry={() => refreshSession()}
        />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login?returnUrl=/admin" replace />;
  }

  if (!isAdmin || forbidden) {
    return (
      <div className="page-container px-4 py-8 sm:px-6">
        <section
          className="mx-auto max-w-lg rounded-xl border border-red-500/35 bg-pw-surface/90 p-6 text-center shadow-lg sm:p-8"
          role="alert"
        >
          <span className="status-badge badge-cancelled">403 — Access Denied</span>
          <h1 className="mt-3 text-2xl font-bold text-white">403 Access Denied</h1>
          <p className="mt-2 text-sm text-slate-300">
            Administrator privileges are required to view the Admin Console. Your
            current user session remains active.
          </p>
          <div className="mt-5 flex flex-col justify-center gap-3 sm:flex-row">
            <Link to="/dashboard" className="btn btn-primary btn-sm">
              Return to Dashboard
            </Link>
            <Link to="/locations" className="btn btn-outline btn-sm">
              Find Parking
            </Link>
          </div>
        </section>
      </div>
    );
  }

  return <Outlet />;
}

export function GuestRoute() {
  const [searchParams] = useSearchParams();
  const { isAuthenticated, authLoading } = useAuth();

  if (authLoading) {
    return (
      <div className="auth-card w-full max-w-[460px] p-5 sm:p-8">
        <LoadingSpinner message="Checking session status..." />
      </div>
    );
  }

  if (isAuthenticated) {
    const safeReturn = getSafeReturnUrl(
      searchParams.get('returnUrl'),
      '/dashboard'
    );
    return <Navigate to={safeReturn} replace />;
  }

  return <Outlet />;
}
