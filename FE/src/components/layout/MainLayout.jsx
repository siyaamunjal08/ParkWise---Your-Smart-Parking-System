import { Outlet } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import Footer from './Footer';
import Navbar from './Navbar';

function MainLayout() {
  const { networkError, refreshSession, clearNetworkError } = useAuth();

  return (
    <>
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <Navbar />

      {networkError && (
        <div className="network-error-banner" role="alert" aria-live="assertive">
          <span>Connection issue: {networkError} Your session was preserved.</span>
          <div className="network-error-banner-actions">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => refreshSession()}
            >
              Retry
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={clearNetworkError}
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <main id="main-content">
        <Outlet />
      </main>

      <Footer />
    </>
  );
}

export default MainLayout;
