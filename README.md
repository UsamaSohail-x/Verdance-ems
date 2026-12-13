# Verdance: Environmental Monitoring System

A React and Express university project for monitoring air quality, water quality, temperature and humidity, and noise across a shared network seeded with 13 simulated Greater Manchester stations.

All readings are simulated. Node.js generates the latest values every 30 seconds by default. Socket.IO sends each committed sample to signed-in browsers using WebSocket transport. The dashboard shows WebSocket live when a sample arrives. Run `npm.cmd run test:socket` from the root after installing both sets of dependencies. Open Monitoring Locations and select a station to see stored history. Other historical charts, range summaries and exports still use the preview generator in `src/data/environmentalData.js`.

## Features

- Overview dashboard with five KPI cards, trend charts, an AQI distribution chart, a station map, recent alerts, station status and a readings table
- Air quality page with AQI gauge, US EPA AQI scale, PM2.5, PM10, NO₂, SO₂, O₃ and CO₂, WHO guideline comparison and station table
- Water quality page with WQI, pH, dissolved oxygen, turbidity, water temperature and TDS
- Temperature and humidity page with daily min–max ranges and daily or weekly comparisons
- Noise page with LAeq, LAmax, classification bands, a 24-hour profile and noise alerts
- Monitoring locations page with an interactive Leaflet map, search, filters and station details; administrators can add, edit, change status of and remove stations. Administrators can also add, rename, pause, enable and remove simulated sensors
- Shared alerts with severity, category, status and read filters, search, administrator acknowledgement and automatic closure
- Reports page with period summaries, comparison against the previous period, per-group reports, print to PDF and CSV or JSON export
- Server-side sign-in, registration and profile management with MongoDB, bcrypt and short-lived JWTs
- Settings for profile, read-only role, local thresholds, units (°C or °F) and security
- Global search (press `/`), a global date range (24 hours, 7, 30 or 90 days, or a custom range), a collapsible sidebar and a mobile navigation drawer

## Accounts

Follow [server setup](server/README.md) before starting the frontend. Register a new test identity. The prototype password store is removed on startup. Do not use real credentials or personal data.
The frontend keeps access tokens in memory. A refresh requires another login. Sign out invalidates all active tokens for the account.

## Tech stack

React 18, Vite 5, Tailwind CSS 3, React Router 6, Recharts 2, Leaflet with React Leaflet, and Lucide icons. Map tiles come from OpenStreetMap. Photographs are from Unsplash and are served from `public/images`.

## Getting started

Use Node.js 24 LTS or another supported runtime compatible with both package files.

```bash
npm install
```

```bash
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

The development server runs at http://127.0.0.1:5173.

## Production build

```bash
npm run build
```

```bash
npm run preview
```

The build is written to `dist/`.

## Hosting

Keep this development version local. A deployed frontend will require a separately hosted API, HTTPS, an explicit VITE_API_URL and matching CLIENT_ORIGIN. The reading simulator still runs locally.

## Project structure

```
src/
  components/   Shared UI: Sidebar, Topbar, MetricCard, ChartCard, DataTable,
                AlertItem, MapView, Modal, Dropdown, DateRangePicker and more
  context/      AuthContext (JWT sessions) and AppContext (range, stations,
                alerts, settings, notifications)
  data/         Station display labels, alert labels and the reading generator
  layouts/      DashboardLayout and AuthLayout
  pages/        One file per route
  utils/        Formatting, AQI/WQI/noise bands, CSV export, hooks
```

## Limitations

- The backend manages accounts, stations, sensors, rules and shared alerts. For a new verdance_dev database run `npm.cmd --prefix server run seed:stations`. For an existing Step 19 database stop the old API and run `npm.cmd --prefix server run migrate:sensors` before starting the new API. See server/README.md for migration details. Browser-only station edits are not imported. Historical previews, alert read flags and display preferences remain local.
- Password recovery, password changes, two-factor authentication and message delivery are disabled.
- Station names refer to real places, but no monitoring hardware is installed there.

## Credits

Photographs: Unsplash (unsplash.com), used under the Unsplash License. Map data © OpenStreetMap contributors.
