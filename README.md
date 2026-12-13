# Verdance: Environmental Monitoring System

A React and Express university project for monitoring air quality, water quality, temperature and humidity, and noise across a shared network seeded with 13 simulated Greater Manchester stations.

All readings are simulated. The Node.js simulator generates measurements every 30 seconds by default. The server saves them to MongoDB, evaluates alert rules and sends committed batches to signed-in browsers over Socket.IO using WebSocket transport.

Dashboard trends, station history, reports and CSV or JSON exports use stored observations. Periods use UTC and averages are weighted by sample counts. Collection starts when the simulator runs. A gap means no sample was recorded. The thresholds are for demonstration only.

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

Express, MongoDB with Mongoose, Socket.IO, React 18, Vite 5, Tailwind CSS 3, React Router 6, Recharts 2, Leaflet with React Leaflet, and Lucide icons. Map tiles come from OpenStreetMap. Photographs are from Unsplash and are served from `public/images`.

## Getting started

These PowerShell instructions assume Node.js 26 and npm. Run commands from the repository root. Install both lockfiles on a fresh checkout.

```powershell
npm.cmd ci
npm.cmd --prefix server ci
```

Follow [API setup and private settings](server/README.md#local-setup) to configure a development database and generate the JWT secret. On a fresh verdance_dev database, run `npm.cmd --prefix server run seed:stations` once to create 13 example stations and 25 simulated sensors. See the API guide before migrating an older database.

Start the API in one terminal.

```powershell
npm.cmd --prefix server start
```

Start Vite in a second terminal.

```powershell
npm.cmd run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

Open [Verdance](http://127.0.0.1:5173). Registration creates a Public Viewer. The [administrator setup](server/README.md#local-administrator-provisioning) explains how to grant management access to a development account.

## Tests and continuous integration

After installing both lockfiles, run the checks below without a live API or Atlas credentials. The integration command starts an isolated MongoDB replica set and may download the MongoDB executable on its first run.

```powershell
npm.cmd run lint
npm.cmd --prefix server run lint
npm.cmd --prefix server test
npm.cmd test
npm.cmd --prefix server run test:integration
```

[Verdance CI](.github/workflows/ci.yml) runs these checks and verifies the production build on pushes and pull requests to main. It can also be started manually. See [the CI notes](docs/evidence/step30-ci.md) for the local results and limits of the checks.

## Production build

```bash
npm run build
npm run check:build
```

```bash
npm run preview
```

The build is written to `dist/`.

## Hosting

The frontend needs a persistent Express and Socket.IO backend. For a hosted build, set VITE_API_URL to the public HTTPS API base ending in /api. Set CLIENT_ORIGIN on the backend to the frontend origin. Database credentials and JWT secrets belong only on the backend. The CI workflow does not deploy the application.

## Project structure

```
src/
  components/   Shared UI: Sidebar, Topbar, MetricCard, ChartCard, DataTable,
                AlertItem, MapView, Modal, Dropdown, DateRangePicker and more
  context/      AuthContext (JWT sessions) and AppContext (range, stations,
                alerts, settings, notifications)
  data/         Display labels and stored-reading aggregation
  services/     API client and authenticated WebSocket connection
  layouts/      DashboardLayout and AuthLayout
  pages/        One file per route
  utils/        Formatting, AQI/WQI/noise bands, CSV export, hooks
server/         Express API, database models, simulator and server tests
test/           Data and WebSocket tests
ui-tests/       React regression tests
docs/evidence/  Development checks and limitations
```

## Limitations

- Display preferences and alert read flags are local to the browser. Historical reports use retained measurements from sensors still in the inventory.
- Password recovery, password changes, two-factor authentication and message delivery are disabled.
- Station names refer to real places, but no monitoring hardware is installed there.

## Credits

Photographs: Unsplash (unsplash.com), used under the Unsplash License. Map data © OpenStreetMap contributors.
