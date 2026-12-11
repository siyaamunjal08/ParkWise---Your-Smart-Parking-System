import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

const DEFAULT_NAV_LINKS = [
  { id: 'home', label: 'Home', to: '/' },
  { id: 'locations', label: 'Find Parking', to: '/locations' },
  { id: 'booking', label: 'Book a Slot', to: '/booking' },
  { id: 'dashboard', label: 'Dashboard', to: '/dashboard' },
  { id: 'history', label: 'History', to: '/history' },
  { id: 'admin', label: 'Admin Console', to: '/admin', adminOnly: true },
];

function Navbar({ navLinks = DEFAULT_NAV_LINKS }) {
  const navigate = useNavigate();
  const { user, authLoading, logout } = useAuth();
  const { showToast } = useToast();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const visibleLinks = navLinks.filter((link) => {
    if (link.adminOnly) {
      return user?.role === 'admin';
    }
    return true;
  });

  const handleLogout = () => {
    setIsMobileMenuOpen(false);
    logout();
    showToast('You have been logged out.', 'info');
    navigate('/login');
  };

  return (
    <header className="site-header sticky top-0 z-[200] border-b border-white/10 bg-pw-base/95 backdrop-blur-md">
      <div className="header-inner mx-auto flex max-w-[1200px] items-center justify-between gap-2 px-4 py-2.5 sm:gap-4 md:px-5 lg:gap-6 lg:px-6">
        <Link
          to="/"
          className="logo shrink-0"
          aria-label="Smart Parking System home"
          onClick={() => setIsMobileMenuOpen(false)}
        >
          <strong>ParkWise</strong>
        </Link>

        <nav
          aria-label="Main navigation"
          className="site-nav hidden min-w-0 md:flex md:flex-1 md:justify-center"
        >
          <ul className="flex items-center gap-3 lg:gap-6">
            {visibleLinks.map((link) => (
              <li key={link.id}>
                <NavLink
                  to={link.to}
                  end={link.to === '/'}
                  className={({ isActive }) =>
                    `whitespace-nowrap text-xs lg:text-sm ${isActive ? 'nav-active' : ''}`
                  }
                >
                  {link.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <div id="header-auth" className="header-auth flex items-center gap-1.5 sm:gap-2">
            {user ? (
              <>
                <span
                  className="header-user-badge max-w-[88px] truncate sm:max-w-[140px] lg:max-w-[200px]"
                  title={user.email || user.name}
                >
                  {user.name || user.email}
                </span>
                <button
                  type="button"
                  className="btn btn-outline btn-sm px-2.5 text-xs sm:px-3 sm:text-sm"
                  onClick={handleLogout}
                >
                  Logout
                </button>
              </>
            ) : authLoading ? (
              <span className="header-user-badge text-xs" aria-live="polite">
                Verifying...
              </span>
            ) : (
              <>
                <Link
                  to="/login"
                  className="header-login-link px-2.5 text-xs sm:px-4 sm:text-sm"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  className="header-register-link px-2.5 text-xs sm:px-4 sm:text-sm"
                >
                  Register
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-white/15 bg-pw-elevated/80 text-slate-200 transition hover:bg-slate-700 hover:text-white md:hidden"
            aria-label={isMobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={isMobileMenuOpen}
            aria-controls="mobile-nav-menu"
            onClick={() => setIsMobileMenuOpen((prev) => !prev)}
          >
            {isMobileMenuOpen ? (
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
            ) : (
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
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {isMobileMenuOpen && (
        <nav
          id="mobile-nav-menu"
          aria-label="Mobile navigation"
          className="border-t border-white/10 bg-pw-surface/95 px-4 py-3 md:hidden"
        >
          <ul className="flex flex-col gap-1">
            {visibleLinks.map((link) => (
              <li key={link.id}>
                <NavLink
                  to={link.to}
                  end={link.to === '/'}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `block rounded-md px-3 py-2 text-sm font-medium transition ${
                      isActive
                        ? 'bg-pw-primary/20 text-white'
                        : 'text-slate-300 hover:bg-white/5 hover:text-white'
                    }`
                  }
                >
                  {link.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </header>
  );
}

export default Navbar;
