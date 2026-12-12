# Verdance: Environmental Monitoring System

A React frontend prototype for monitoring air quality, water quality, temperature and humidity, and noise across a network of 13 stations in Greater Manchester. It was built as a university project.

All readings are simulated. A seeded generator in `src/data/environmentalData.js` produces them in the browser, so values are stable between reloads but are not measurements from real sensors. The interface labels this on every page.

## Features

- Overview dashboard with five KPI cards, trend charts, an AQI distribution chart, a station map, recent alerts, station status and a readings table
- Air quality page with AQI gauge, US EPA AQI scale, PM2.5, PM10, NO₂, SO₂, O₃ and CO₂, WHO guideline comparison and station table
- Water quality page with WQI, pH, dissolved oxygen, turbidity, water temperature and TDS
- Temperature and humidity page with daily min–max ranges and daily or weekly comparisons
- Noise page with LAeq, LAmax, classification bands, a 24-hour profile and noise alerts
- Monitoring locations page with an interactive Leaflet map, search, filters and station details; administrators can add, edit, change status of and remove stations
- Alerts page with severity, category and read-state filters, search, mark as read or unread, and dismiss
- Reports page with period summaries, comparison against the previous period, per-group reports, print to PDF and CSV or JSON export
- Demo sign-in, registration and password reset screens with validation
- Settings for profile, role, notification preferences, thresholds, units (°C or °F) and security
- Global search (press `/`), a global date range (24 hours, 7, 30 or 90 days, or a custom range), a collapsible sidebar and a mobile navigation drawer

## Demo account

| Email | Password |
| --- | --- |
| demo@verdance.app | monitor2026 |

You can also register a new account. Accounts are stored in the browser's local storage only. Do not use a real password.

## Tech stack

React 18, Vite 5, Tailwind CSS 3, React Router 6, Recharts 2, Leaflet with React Leaflet, and Lucide icons. Map tiles come from OpenStreetMap. Photographs are from Unsplash and are served from `public/images`.

## Getting started

Requires Node.js 18 or later.

```bash
npm install
```

```bash
npm run dev
```

The development server runs at http://localhost:5173.

## Production build

```bash
npm run build
```

```bash
npm run preview
```

The build is written to `dist/`.

## Deploying to Vercel

The repository includes `vercel.json`, which rewrites every non-asset path to `index.html` so that refreshing a nested route such as `/locations/VD-AQ-103` works.

Using the Vercel dashboard:

1. Push this folder to a GitHub repository.
2. In Vercel, choose Add New > Project and import the repository.
3. Vercel detects Vite. Keep the defaults: build command `npm run build`, output directory `dist`.
4. Select Deploy.

Using the Vercel CLI:

```bash
npm install -g vercel
```

```bash
vercel --prod
```

## Project structure

```
src/
  components/   Shared UI: Sidebar, Topbar, MetricCard, ChartCard, DataTable,
                AlertItem, MapView, Modal, Dropdown, DateRangePicker and more
  context/      AuthContext (demo auth) and AppContext (range, stations,
                alerts, settings, notifications)
  data/         Station list, alert seed data and the reading generator
  layouts/      DashboardLayout and AuthLayout
  pages/        One file per route
  utils/        Formatting, AQI/WQI/noise bands, CSV export, hooks
```

## Limitations

- No backend. Data, accounts and settings live in the browser.
- Authentication is a demonstration and is not secure.
- Email and SMS notification settings are stored but nothing is sent.
- Station names refer to real places, but no monitoring hardware is installed there.

## Credits

Photographs: Unsplash (unsplash.com), used under the Unsplash License. Map data © OpenStreetMap contributors.
