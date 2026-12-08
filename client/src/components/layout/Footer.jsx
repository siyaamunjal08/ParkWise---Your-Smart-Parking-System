import { Link } from 'react-router-dom';

const CURRENT_YEAR = new Date().getFullYear();

function Footer() {
  return (
    <footer className="site-footer mt-auto border-t border-white/10 bg-pw-base/95 px-4 py-8 sm:px-6 lg:px-8">
      <div className="footer-inner mx-auto grid max-w-[1200px] grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
        <div className="footer-brand min-w-0">
          <strong>ParkWise</strong>
          <p>
            Smart Parking Lot Booking &amp; Intelligent Slot Recommendation System.
          </p>
        </div>

        <nav aria-label="Footer navigation">
          <h3>Quick Links</h3>
          <ul>
            <li>
              <Link to="/#features">Features</Link>
            </li>
            <li>
              <Link to="/#how-it-works">How It Works</Link>
            </li>
            <li>
              <Link to="/#statistics">Statistics</Link>
            </li>
            <li>
              <Link to="/locations">Find Parking</Link>
            </li>
          </ul>
        </nav>

        <div>
          <h3>Account</h3>
          <ul>
            <li>
              <Link to="/login">Login</Link>
            </li>
            <li>
              <Link to="/register">Register</Link>
            </li>
          </ul>
        </div>

        <div>
          <h3>Contact</h3>
          <address>
            <p>
              Email:{' '}
              <a href="mailto:support@smartparking.com">support@smartparking.com</a>
            </p>
            <p>
              Phone: <a href="tel:+911234567890">+91 12345 67890</a>
            </p>
          </address>
        </div>
      </div>

      <div className="footer-bottom">
        <p>&copy; {CURRENT_YEAR} ParkWise. All rights reserved.</p>
      </div>
    </footer>
  );
}

export default Footer;
