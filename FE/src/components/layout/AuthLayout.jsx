import { Link, NavLink, Outlet } from 'react-router-dom';
import Footer from './Footer';

function AuthLayout() {
  return (
    <>
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <header className="site-header sticky top-0 z-[200] border-b border-white/10 bg-pw-base/95 backdrop-blur-md">
        <div className="header-inner mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-2 px-4 py-2.5 sm:flex-nowrap sm:gap-4 sm:px-6">
          <Link to="/" className="logo shrink-0" aria-label="ParkWise home">
            <strong>ParkWise</strong>
          </Link>

          <nav
            aria-label="Main navigation"
            className="site-nav order-3 w-full border-t border-white/10 pt-2 sm:order-none sm:w-auto sm:border-t-0 sm:pt-0"
          >
            <ul className="flex items-center justify-center gap-4 text-xs sm:justify-start sm:gap-6 sm:text-sm">
              <li>
                <Link to="/">Home</Link>
              </li>
              <li>
                <Link to="/locations">Find Parking</Link>
              </li>
            </ul>
          </nav>

          <div className="header-auth flex shrink-0 items-center gap-1.5 sm:gap-2">
            <NavLink
              to="/login"
              className={({ isActive }) =>
                `px-3 text-xs sm:px-4 sm:text-sm ${
                  isActive ? 'header-login-link nav-active' : 'header-login-link'
                }`
              }
            >
              Login
            </NavLink>
            <NavLink
              to="/register"
              className={({ isActive }) =>
                `px-3 text-xs sm:px-4 sm:text-sm ${
                  isActive ? 'header-register-link nav-active' : 'header-register-link'
                }`
              }
            >
              Register
            </NavLink>
          </div>
        </div>
      </header>

      <main
        id="main-content"
        className="page-container auth-page-main px-4 py-8 sm:px-6 lg:py-12"
      >
        <Outlet />
      </main>

      <Footer />
    </>
  );
}

export default AuthLayout;
