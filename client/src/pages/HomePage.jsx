import { Link } from 'react-router-dom';
import FeatureCard from '../components/common/FeatureCard';
import StatCard from '../components/common/StatCard';
import StepCard from '../components/common/StepCard';

const FEATURES = [
  {
    id: 'real-time',
    title: 'Real-Time Availability',
    description:
      'View live slot status across parking lots and pick an open spot instantly.',
    icon: (
      <svg
        className="feature-icon"
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="10" />
        <polyline points="12 6 12 12 16 14" />
      </svg>
    ),
  },
  {
    id: 'recommendations',
    title: 'Intelligent Recommendations',
    description:
      'Get slot suggestions based on your location, vehicle type, and preferred parking duration.',
    icon: (
      <svg
        className="feature-icon"
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z" />
      </svg>
    ),
  },
  {
    id: 'quick-booking',
    title: 'Quick Booking',
    description:
      'Reserve a slot in a few clicks and receive confirmation details right away.',
    icon: (
      <svg
        className="feature-icon"
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
        <line x1="16" y1="2" x2="16" y2="6" />
        <line x1="8" y1="2" x2="8" y2="6" />
        <line x1="3" y1="10" x2="21" y2="10" />
        <path d="m9 16 2 2 4-4" />
      </svg>
    ),
  },
  {
    id: 'booking-history',
    title: 'Booking History',
    description:
      'Track past reservations and manage upcoming bookings from one dashboard.',
    icon: (
      <svg
        className="feature-icon"
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
        <path d="M3 3v5h5" />
        <polyline points="12 7 12 12 15 15" />
      </svg>
    ),
  },
];

const STEPS = [
  {
    stepNumber: '01',
    title: 'Search a Location',
    description:
      'Enter your destination or select a nearby parking lot from the map view.',
  },
  {
    stepNumber: '02',
    title: 'View Available Slots',
    description:
      'Browse real-time slot availability and compare options by distance, price, and vehicle type.',
  },
  {
    stepNumber: '03',
    title: 'Book Your Slot',
    description:
      'Choose a slot, confirm your booking details, and secure your reservation instantly.',
  },
  {
    stepNumber: '04',
    title: 'Park with Confidence',
    description:
      'Arrive at your reserved slot, check in, and enjoy a stress-free parking experience.',
  },
];

const STATS = [
  {
    valueId: 'stat-total-slots',
    labelId: 'stat-total-slots-label',
    value: '1,250',
    label: 'Total Parking Slots',
  },
  {
    valueId: 'stat-available',
    labelId: 'stat-available-label',
    value: '842',
    label: 'Available Now',
  },
  {
    valueId: 'stat-occupied',
    labelId: 'stat-occupied-label',
    value: '408',
    label: 'Currently Occupied',
  },
  {
    valueId: 'stat-bookings',
    labelId: 'stat-bookings-label',
    value: '3,680',
    label: 'Bookings This Month',
  },
];

function HomePage() {
  return (
    <>
      <section
        id="hero"
        className="mx-auto grid max-w-[1200px] grid-cols-1 items-center gap-8 px-4 py-10 sm:px-6 md:grid-cols-2 md:gap-10 md:py-14 lg:gap-12 lg:py-16"
        aria-labelledby="hero-heading"
      >
          <div className="hero-content flex flex-col items-center text-center md:items-start md:text-left">
            <span className="hero-eyebrow">Smart Parking Platform</span>
            <h1 id="hero-heading">Book Your Parking Slot in Seconds</h1>
            <p className="hero-subtitle">
              Find available slots, get smart recommendations, and reserve your spot
              before you arrive. No more circling the lot.
            </p>
            <div className="hero-cta-group flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:flex-wrap sm:justify-center md:justify-start">
              <Link to="/locations" className="btn btn-primary">
                Find Parking
              </Link>
              <a href="#how-it-works" className="btn btn-outline">
                How It Works
              </a>
            </div>
          </div>

          <figure className="hero-figure">
            <img
              src="/assets/images/hero-parking.svg"
              alt="Illustration of a ParkWise lot with available and occupied slots"
              width="600"
              height="400"
              fetchPriority="high"
            />
          </figure>
        </section>

        <section
          id="features"
          className="mx-auto max-w-[1200px] px-4 py-10 sm:px-6 lg:py-14"
          aria-labelledby="features-heading"
        >
          <header>
            <h2 id="features-heading">Features</h2>
            <p>Everything you need for a seamless parking experience.</p>
          </header>

          <div className="features-grid grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((feature) => (
              <FeatureCard
                key={feature.id}
                title={feature.title}
                description={feature.description}
                icon={feature.icon}
              />
            ))}
          </div>
        </section>

        <section
          id="how-it-works"
          className="mx-auto max-w-[1200px] px-4 py-10 sm:px-6 lg:py-14"
          aria-labelledby="how-it-works-heading"
        >
          <header>
            <h2 id="how-it-works-heading">How It Works</h2>
            <p>From search to parking in four simple steps.</p>
          </header>

          <ol className="steps-grid grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((step) => (
              <li key={step.stepNumber}>
                <StepCard
                  stepNumber={step.stepNumber}
                  title={step.title}
                  description={step.description}
                />
              </li>
            ))}
          </ol>

          <p className="how-it-works-action">
            <Link to="/locations" className="btn btn-primary">
              Find Parking
            </Link>
          </p>
        </section>

        <section
          id="statistics"
          className="mx-auto max-w-[1200px] px-4 py-10 sm:px-6 lg:py-14"
          aria-labelledby="statistics-heading"
        >
          <header>
            <h2 id="statistics-heading">Parking Statistics</h2>
            <p>Platform Network Capacity &amp; Citywide Partner Coverage.</p>
          </header>

          <div className="statistics-grid grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {STATS.map((stat) => (
              <StatCard
                key={stat.valueId}
                valueId={stat.valueId}
                labelId={stat.labelId}
                value={stat.value}
                label={stat.label}
              />
            ))}
          </div>
        </section>

        <section
          id="cta"
          className="mx-auto max-w-[1200px] px-4 py-12 text-center sm:px-6 lg:py-16"
          aria-labelledby="cta-heading"
        >
          <h2 id="cta-heading">Ready to Find Your Spot?</h2>
          <p>
            Join thousands of drivers who save time with ParkWise every day.
          </p>
          <div className="cta-actions mt-6 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <Link to="/locations" className="btn btn-primary">
              Find Parking
            </Link>
            <Link to="/register" className="btn btn-outline">
              Register
            </Link>
            <Link to="/login" className="btn btn-outline">
              Login
            </Link>
          </div>
      </section>
    </>
  );
}

export default HomePage;
