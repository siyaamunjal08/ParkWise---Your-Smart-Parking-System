# ParkWise — Smart Parking Management System (Full MERN Stack)

**ParkWise** is a full-stack smart parking discovery, booking, and facility management platform organized cleanly across **three evaluation folders**: starting as a static client-side web app in **`CE1/`**, adding a secure Node.js + Express 5 + MongoDB Atlas MVC backend in **`CE2/`**, and upgrading the frontend into a modern **React + Vite + Tailwind CSS Single Page Application** connected cross-origin via **Axios & CORS** in **`FE/`**.

---

## Live Deployment

- **React Frontend (Netlify):** https://parkwise-your-smart-parking-system.netlify.app
- **Express REST API (Render):** https://parkwise-your-smart-parking-system.onrender.com
- **API Liveness Check:** https://parkwise-your-smart-parking-system.onrender.com/api/health
- **Database Readiness Check:** https://parkwise-your-smart-parking-system.onrender.com/api/ready

---

## Evolution Across All 3 Evaluations

| Evaluation | Folder | Focus Area | Key Technologies & Deliverables |
| :--- | :--- | :--- | :--- |
| **Eval-1** | `CE1/` | Static Frontend & Browser Storage | Semantic HTML5, CSS3 glassmorphism dark UI, modular Vanilla JavaScript, client-side validation (`validation.js`), `localStorage`/`sessionStorage` data adapter (`storage.js`), and `data/parking.json` 60-slot template. |
| **Eval-2** | `CE2/` | Backend MVC, Security & Concurrency | Node.js, Express 5 (`express`), MongoDB Atlas & Mongoose (`server/models/`, `server/controllers/`, `server/routes/`, `server/middleware/`, `server/services/`), `bcryptjs` password hashing, JWT Bearer auth, RBAC (`requireAuth`, `requireAdmin`), Helmet CSP, rate limiting, MongoDB ACID transactions, UUIDv4 `requestId` idempotency, 30s booking expiry sweeper, static `public/` client, Postman collection, and `node:test` unit + integration suites (`tests/`). |
| **Eval-3** | `FE/` | React SPA & MERN Integration | React 19 + Vite (`FE/`), JSX functional components, `props`, `useState`, controlled forms, conditional rendering, lists & keys, `useEffect` (with debounce, polling, Leaflet map, and timer cleanup), React Router (`BrowserRouter`, nested `MainLayout`/`AuthLayout` with `<Outlet />`, parameterized `/booking/:locationId`), Context API (`AuthContext`, `ToastContext`), Axios request/response interceptors, Tailwind CSS v4 responsive layouts, Protected/Admin/Guest route guards, Express `cors`, and Netlify SPA routing (`netlify.toml` + `FE/public/_redirects`). |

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
│   FE/ — React 19 + Vite + Tailwind CSS + React Router + Leaflet      │
│   Context API (Auth & Toast) • Axios Interceptors • sessionStorage   │
└──────────────────────────────────┬───────────────────────────────────┘
                                   │ HTTPS REST + CORS + Bearer JWT
┌──────────────────────────────────▼───────────────────────────────────┐
│                  Express 5 API Server (Render)                       │
│   CE2/server/ — CORS • Helmet • Rate Limiter • Auth/RBAC Middleware  │
│   MVC Controllers • Booking Transaction Service • Expiry Sweeper     │
└──────────────────────────────────┬───────────────────────────────────┘
                                   │ Mongoose (Replica Set)
┌──────────────────────────────────▼───────────────────────────────────┐
│                      MongoDB Atlas Cluster                           │
│   Users • ParkingLocations • ParkingSlots • Bookings • Vehicles      │
└──────────────────────────────────────────────────────────────────────┘
```

---

## Repository Structure

```text
ParkWise/
├── CE1/                     # Continuous Evaluation 1 — Vanilla HTML, CSS, JS & data/parking.json
│   ├── assets/images/       # SVG illustrations and icons
│   ├── css/                 # Page stylesheets (style, auth, booking, dashboard, history)
│   ├── data/                # Original 60-slot parking.json template
│   ├── js/                  # Vanilla JS modules & localStorage adapter
│   └── *.html               # Static pages (index, booking, dashboard, history, login, register)
├── CE2/                     # Continuous Evaluation 2 — Express 5 MVC Backend (deployed on Render)
│   ├── server/
│   │   ├── config/          # Environment validation (.env resolution) & MongoDB connection
│   │   ├── controllers/     # Auth, location, booking & vehicle request handlers
│   │   ├── middleware/      # JWT/RBAC auth guards & rate limiters
│   │   ├── models/          # Mongoose schemas (User, ParkingLocation, ParkingSlot, Booking, Vehicle)
│   │   ├── routes/          # REST route definitions (/api/auth, /locations, /bookings, /vehicles, /admin)
│   │   ├── scripts/         # DB check, demo seeder, interactive admin CLI, syntax linter
│   │   ├── services/        # Atomic booking transactions, cancellation, recommendations & expiry sweeper
│   │   └── utils/           # Password hashing, JWT signing & DTO sanitization
│   ├── public/              # Eval-2 Vanilla HTML/CSS/JS frontend (retained for CE2 test suite)
│   ├── data/                # 60-slot parking.json template served at /data/parking.json
│   ├── postman/             # Postman v2.1 collection & environment template
│   ├── tests/               # Node native test runner unit & integration suites
│   ├── package.json         # Backend scripts & dependencies
│   └── .env.example         # Backend environment template
├── FE/                      # Eval-3 React 19 + Vite + Tailwind v4 SPA (deployed on Netlify)
│   ├── public/              # Static assets & SPA _redirects fallback
│   ├── src/
│   │   ├── components/      # Reusable functional components (layout, common, auth, locations, booking, dashboard, admin)
│   │   ├── context/         # AuthContext & ToastContext (Context API + useContext)
│   │   ├── hooks/           # Custom hooks (useDebounce, useCountdown)
│   │   ├── pages/           # Route pages (Home, Locations, Booking, Login, Register, Dashboard, History, Admin, NotFound)
│   │   ├── services/        # Axios instance + auth, location, booking, vehicle & admin API modules
│   │   └── utils/           # Validation, formatters, sessionStorage helper, safe returnUrl guard
│   ├── package.json         # Frontend scripts & dependencies
│   └── .env.example         # Frontend environment template (VITE_API_BASE_URL)
├── netlify.toml             # Netlify build settings (base = "FE", publish = "dist") & /* -> /index.html 200 redirect
├── package.json             # Root monorepo helper scripts delegating to CE2 and FE
└── README.md                # Project documentation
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

### 1. Backend Setup (`CE2/`)
```powershell
npm --prefix CE2 install
Copy-Item CE2/.env.example .env
```
Configure `.env` (at repo root or `CE2/.env`):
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
npm --prefix CE2 run db:check
npm run seed:demo
npm run admin:create
npm run dev:be
```
Backend runs on `http://localhost:5000`.

### 2. React Frontend Setup (`FE/`)
Open a second terminal:
```powershell
npm --prefix FE install
npm run dev:fe
```
Frontend runs on `http://localhost:5173` (Vite proxies `/api` to `http://localhost:5000` locally, or uses `VITE_API_BASE_URL` when set).

---

## Deployment Configuration

- **Render (`CE2/` Backend):** Root `package.json` includes `postinstall` (`npm --prefix CE2 install`) and `start` (`npm --prefix CE2 start`), so Render works whether Root Directory is `.` or `CE2`. Set `MONGODB_URI`, `JWT_SECRET`, and `CORS_ORIGIN=https://parkwise-your-smart-parking-system.netlify.app` in Render Environment Variables.
- **Netlify (`FE/` Frontend):** Root `netlify.toml` sets `base = "FE"`, `command = "npm run build"`, `publish = "dist"`, and SPA `/* -> /index.html` (`200`), alongside `FE/public/_redirects`. Set `VITE_API_BASE_URL=https://parkwise-your-smart-parking-system.onrender.com` in Netlify Environment Variables (and if Netlify UI overrides Base directory, set it to `FE` or leave blank).

---

## Verification & Testing Commands

```powershell
# Syntax check across backend/legacy files (CE2) and oxlint across React files (FE)
npm run lint

# Run CE2 unit tests (tests/ directory)
npm run test:unit

# Run CE2 MongoDB replica-set integration tests (uses TEST_MONGODB_URI)
npm run test:integration

# Build React SPA for production (outputs to FE/dist)
npm run build:fe
```

---

## Honest Technical Boundaries

To keep the scope realistic and transparent, the following items are intentionally out of scope:
- **No Real Payment Gateway:** Tariffs are computed and stored as non-negative integer paise (`pricePerHourPaise`); Stripe/Razorpay checkout is not integrated.
- **No File Uploads:** Facility icons and maps use vector SVGs and OpenStreetMap coordinates without Multer binary uploads.
- **No Advance Calendar Reservations:** Bookings are immediate on-demand allocations (1–24 hours).
- **No WebSockets:** Live countdowns use `serverTime`-synchronized client intervals and periodic visibility-aware polling.
- **No External Vehicle Registry or PDF Export:** Vehicle numbers are validated by pattern and normalized locally; booking history renders interactively in-browser.
