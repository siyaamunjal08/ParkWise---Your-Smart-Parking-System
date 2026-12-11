# ParkWise — React Frontend (`FE`)

React 19 + Vite frontend for **ParkWise**, migrated from vanilla JavaScript into component-based React architecture with Tailwind CSS v4, React Router, Context API, Axios, and Leaflet.

## Routes (`src/App.jsx`)

- **Public (`MainLayout`):** `/`, `/locations`, `/booking`, `/booking/:locationId`, `*` (`NotFoundPage`)
- **Authenticated (`ProtectedRoute`):** `/dashboard`, `/history`
- **Admin (`AdminRoute`):** `/admin`
- **Guest Only (`AuthLayout` + `GuestRoute`):** `/login`, `/register`

## Scripts

```bash
npm run dev      # Start Vite dev server (proxies /api -> http://localhost:5000)
npm run build    # Build production bundle into dist/
npm run lint     # Run oxlint across src/
npm run preview  # Preview built bundle locally
```

## Environment Variables

See `.env.example`:
- `VITE_API_BASE_URL` — Backend API origin used in production builds (for example on Netlify). Leave empty in local Vite dev mode to use the `/api` dev proxy.
