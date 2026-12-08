import { Link } from 'react-router-dom';

function NotFoundPage() {
  return (
    <div className="page-container auth-page-main px-4 py-8 sm:px-6 lg:py-12">
      <section
        className="auth-card not-found-card w-full max-w-[460px] p-5 sm:p-8"
        aria-labelledby="not-found-heading"
      >
        <span className="hero-eyebrow">404 — Page Not Found</span>
        <h1 id="not-found-heading">We couldn&apos;t find that page</h1>
        <p className="page-subtitle">
          The route you requested does not exist on ParkWise. Return home or browse
          available parking locations.
        </p>
        <div className="cta-actions flex w-full flex-col justify-center gap-3 sm:w-auto sm:flex-row">
          <Link to="/" className="btn btn-primary">
            Back to Home
          </Link>
          <Link to="/locations" className="btn btn-outline">
            Find Parking
          </Link>
        </div>
      </section>
    </div>
  );
}

export default NotFoundPage;
