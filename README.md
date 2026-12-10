# ParkWise — Smart Parking Management System (Full MERN Stack)

**ParkWise** is a full-stack smart parking discovery, booking, and facility management platform built iteratively across **three evaluations**: starting as a client-side web app in **Eval-1**, adding a secure Node.js + Express 5 + MongoDB Atlas backend in **Eval-2**, and upgrading the frontend into a modern **React + Vite + Tailwind CSS Single Page Application** connected cross-origin via **Axios & CORS** in **Eval-3**.

---

## Live Deployment

- **React Frontend (Netlify):** https://parkwise-your-smart-parking-system.netlify.app
- **Express REST API (Render):** https://parkwise-your-smart-parking-system.onrender.com
- **API Liveness Check:** https://parkwise-your-smart-parking-system.onrender.com/api/health
- **Database Readiness Check:** https://parkwise-your-smart-parking-system.onrender.com/api/ready

---

## Evolution Across All 3 Evaluations

| Evaluation | Focus Area | Key Technologies & Deliverables |
| :--- | :--- | :--- |
| **Eval-1 (CE1)** | Static Frontend & Browser Storage | Semantic HTML5, CSS3 glassmorphism dark UI, modular Vanilla JavaScript, client-side validation (`validation.js`), `localStorage`/`sessionStorage` mock data adapter (`storage.js`), `data/parking.json` 60-slot seed template. |
| **Eval-2 (CE2)** | Backend MVC, Security & Concurrency | Node.js, Express 5 (`express`), MongoDB Atlas & Mongoose 8, MVC + Service layer (`models/`, `controllers/`, `routes/`, `middleware/`, `services/`), `bcryptjs` password hashing, JWT Bearer auth, RBAC (`requireAuth`, `requireAdmin`), Helmet CSP, rate limiting, MongoDB ACID transactions, UUIDv4 `requestId` idempotency, 30s booking expiry sweeper, Postman collection, and `node:test` unit + integration suites. |
| **Eval-3 (FE)** | React SPA & MERN Integration | React + Vite (`client/`), JSX functional components, `props`, `useState`, controlled forms, conditional rendering, lists & keys, `useEffect` (with debounce, polling, Leaflet map, and timer cleanup), React Router (`BrowserRouter`, nested `MainLayout`/`AuthLayout` with `<Outlet />`, parameterized `/booking/:locationId`), Context API (`AuthContext`, `ToastContext`), Axios request/response interceptors, Tailwind CSS responsive layouts, Protected/Admin/Guest route guards, Express `cors`, and Netlify SPA routing (`netlify.toml`). |

---

## Core Workflows & Features

### Driver (User)
- **Authentication:** Register and log in with strict client + server validation. Signed JWT and user profile are stored in browser `sessionStorage` (`sps_session`); plaintext passwords are never stored in the browser.
- **Facility Discovery & Interactive Map:** Search active/closed parking locations by keyword, city, or area with debounced requests, pagination, facility details modal, and interactive **Leaflet / OpenStreetMap** pins.
- **Slot Selection & Smart Recommendations:** Navigate to `/booking/:locationId` to view real-time slot availability (`car`, `bike`, `ev`), filter by vehicle type/zone/floor, and view top-3 deterministic rule-based recommendations (price, distance from entry, features).
- **Atomic & Idempotent Booking:** Booking computes estimated cost in integer paise (`pricePerHourPaise`) on the client while the server enforces authoritative start/end times and total amount inside a MongoDB transaction. Unique UUIDv4 `requestId` prevents duplicate bookings on retries.
- **Dashboard & Saved Vehicles:** Live 1-second countdown timer synced to `serverTime`, atomic booking cancellation, 30-second background polling (paused when tab is hidden), and full Saved Vehicles CRUD (`/api/vehicles`) with booking-form autofill.
- **Booking History:** Filter past/active/completed/cancelled bookings, search across snapshots, sort (`newest`, `oldest`, `cost-high`, `cost-low`, `duration-high`), and paginate records.

### Administrator (Operator)
- **Protected Admin Console (`/admin`):** Guarded on both client (`AdminRoute` showing `403 Access Denied` for non-admins without logging out) and server (`requireAuth` + `requireAdmin`). Admin accounts are created exclusively via `npm run admin:create`.
- **Overview Telemetry:** Live system counts across locations, slots, users, and bookings (`GET /api/admin/summary`).
- **Location Lifecycle Management:** Create, edit (with interactive Leaflet pin-picker), publish (`draft` → `active` after precondition checks), close, reopen, and soft-archive locations.
- **Slot Inventory & Audit Log:** Manage per-location slots (`enabled`, `maintenance`, `archived`) and audit customer bookings with safe populated contact details (`passwordHash` strictly excluded).

---

## System Architecture

```text
┌──────────────────────────────────────────────────────────────────────┐
│                   React SPA Frontend (Netlify)                       │
│   client/ — React + Vite + Tailwind CSS + React Router + Leaflet     │
│   Context API (Auth & Toast) • Axios Interceptors • sessionStorage   │
└──────────────────────────────────┬───────────────────────────────────┘
                                   │ HTTPS REST + CORS + Bearer JWT
┌──────────────────────────────────▼───────────────────────────────────┐
│                  Express 5 API Server (Render)                       │
│   server/ — CORS • Helmet • Rate Limiter • Auth/RBAC Middleware      │
│   MVC Controllers • Booking Transaction Service • Expiry Sweeper     │
└──────────────────────────────────┬───────────────────────────────────┘
                                   │ Mongoose 8 (Replica Set)
┌──────────────────────────────────▼───────────────────────────────────┐
│                      MongoDB Atlas Cluster                           │
│   Users • ParkingLocations • ParkingSlots • Bookings • Vehicles      │
└──────────────────────────────────────────────────────────────────────┘
```

---

## Repository Structure

```text
ParkWise-Eval-3/
├── client/                  # Eval-3 React + Vite + Tailwind SPA (deployed on Netlify)
│   ├── public/              # Static assets & SPA _redirects backup
│   └── src/
│       ├── components/      # Reusable functional components (layout, common, auth, locations, booking, dashboard, admin)
│       ├── context/         # AuthContext & ToastContext (Context API + useContext)
│       ├── hooks/           # Custom hooks (useDebounce, useCountdown)
│       ├── pages/           # Route pages (Home, Locations, Booking, Login, Register, Dashboard, History, Admin, NotFound)
│       ├── services/        # Axios instance + auth, location, booking, vehicle & admin API modules
│       └── utils/           # Validation, formatters, sessionStorage helper, safe returnUrl guard
├── server/                  # Eval-2 Express 5 MVC Backend (deployed on Render)
│   ├── config/              # Environment validation & MongoDB connection
│   ├── controllers/         # Auth, location, booking & vehicle request handlers
│   ├── middleware/          # JWT/RBAC auth guards & rate limiters
│   ├── models/              # Mongoose schemas (User, ParkingLocation, ParkingSlot, Booking, Vehicle)
│   ├── routes/              # REST route definitions (/api/auth, /locations, /bookings, /vehicles, /admin)
│   ├── scripts/             # DB check, demo seeder, interactive admin CLI, syntax linter
│   ├── services/            # Atomic booking transactions, cancellation, recommendations & expiry sweeper
│   └── utils/               # Password hashing, JWT signing & DTO sanitization
├── public/                  # Eval-1 / Eval-2 Vanilla HTML/CSS/JS frontend (retained for legacy test suite)
├── data/                    # Original 60-slot parking.json seed template
├── postman/                 # Postman v2.1 collection & environment template
├── tests/                   # Node native test runner unit & integration suites
├── netlify.toml             # Netlify build settings (base = "client") & SPA /* -> /index.html 200 redirect
├── package.json             # Backend scripts & dependencies
└── .env.example             # Backend environment template
```

---

## API Endpoint Summary

| Group | Method & Path | Access | Purpose |
| :--- | :--- | :--- | :--- |
| **Diagnostics** | `GET /api/health`, `GET /api/ready` | Public | Server liveness and MongoDB readiness check |
| **Auth** | `POST /api/auth/register`, `POST /api/auth/login` | Public | Register driver (`role: 'user'`) or authenticate & issue JWT |
| **Profile** | `GET /api/auth/me` | Bearer | Verify token and return current user profile from DB |
| **Locations** | `GET /api/locations`, `GET /api/locations/:locationId` | Public | Search/filter active & closed facilities and fetch facility detail |
| **Slots & AI Recs** | `GET /api/locations/:locationId/slots`, `/recommendations` | Public | Live slot availability and top-3 ranked recommendations |
| **Bookings** | `POST /api/bookings`, `GET /api/bookings/me`, `PATCH /api/bookings/:bookingId/cancel` | Bearer | Atomic slot claim (`requestId`), paginated history & counts, cancellation |
| **Vehicles** | `GET /api/vehicles/me`, `POST /api/vehicles`, `PATCH/DELETE /api/vehicles/:vehicleId` | Bearer | User-isolated saved vehicle CRUD |
| **Admin** | `/api/admin/summary`, `/locations`, `/locations/:id/slots`, `/bookings` | Admin Bearer | System metrics, location/slot lifecycle management, booking audit |

---

## Local Setup (Windows PowerShell)

### 1. Backend Setup
```powershell
npm install
Copy-Item .env.example .env
```
Configure `.env`:
```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>/<application_database>?retryWrites=true&w=majority
TEST_MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>/<test_database>?retryWrites=true&w=majority
JWT_SECRET=<your_long_random_secret>
JWT_EXPIRES_IN=1h
CORS_ORIGIN=http://localhost:5173
```
Initialize database & start the API server:
```powershell
npm run db:check
npm run seed:demo
npm run admin:create
npm run dev
```
Backend runs on `http://localhost:5000`.

### 2. React Frontend Setup (`client/`)
Open a second terminal:
```powershell
cd client
npm install
npm run dev
```
Frontend runs on `http://localhost:5173` (Vite proxies `/api` to `http://localhost:5000` locally, or uses `VITE_API_BASE_URL` when set).

---

## Verification & Testing Commands

```powershell
# Syntax check across backend & legacy frontend files
npm run lint

# Run unit tests (tests/ directory)
npm run test:unit

# Run MongoDB replica-set integration tests (uses TEST_MONGODB_URI)
npm run test:integration

# Build React SPA for production
cd client; npm run build
```

---

## Honest Technical Boundaries

To keep the scope realistic and transparent, the following items are intentionally out of scope:
- **No Real Payment Gateway:** Tariffs are computed and stored as non-negative integer paise (`pricePerHourPaise`); Stripe/Razorpay checkout is not integrated.
- **No File Uploads:** Facility icons and maps use vector SVGs and OpenStreetMap coordinates without Multer binary uploads.
- **No Advance Calendar Reservations:** Bookings are immediate on-demand allocations (1–24 hours).
- **No WebSockets:** Live countdowns use `serverTime`-synchronized client intervals and periodic visibility-aware polling.
- **No External Vehicle Registry or PDF Export:** Vehicle numbers are validated by pattern and normalized locally; booking history renders interactively in-browser.
