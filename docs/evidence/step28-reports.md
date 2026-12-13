# Step 28 — Stored readings in charts and reports

## Implementation

The authenticated GET /api/readings/summary endpoint reads the existing readinghours collection. It returns hourly statistics from the start of the UTC day two days ago and daily statistics for earlier dates within 190 UTC calendar days. Only sensors still in the inventory are included. Pausing a sensor keeps its prior history. Deleting a sensor removes it from reports.

After a stored WebSocket batch, the client normally requests only the current and preceding hour using recent=1. The client replaces these totals to avoid double counting. Inventory changes, a new UTC day or a long interruption trigger a full fetch. A failed fetch clears historical results and offers Retry.

The 24-hour view includes the current, incomplete UTC clock hour and 23 preceding hours. Daily presets include today. Comparisons use the preceding period and whatever measurements are available in it. Charts of longer ranges may group several days. Bins without observations stay empty. A gap inside a larger bin reduces its sample count. The browser clock selects the current period.

Network means are total sums divided by total sample counts. A sensor reporting more often has more influence. Extrema use individual stored minima and maxima. Noise summaries are descriptive arithmetic means of simulated numbers. Display thresholds compare station-period means and are independent of alerts evaluated on individual samples. This is a demonstration, not a safety assessment.

CSV and JSON use a row per observed station and UTC period, including each selected group's sample count and metric means, minima and maxima. Exports always use Celsius. A current period can change between downloads. There is no historical backfill.

## Local evidence

- Six tests passed with `node --test test/reports.test.js` under the Asia/Karachi time zone. They covered UTC dates, gaps, unequal counts, a previous 24-hour period, replacement of repeated totals, exports, empty selections and CSV escaping.
- `server/integration/reports.js` passed using a disposable local MongoDB 8.0.17 replica set. It exercised unauthorized and invalid requests, empty results, persistence, hourly and daily aggregation, a recent query, JSON output and exclusion of a deleted sensor. Five simulated temperatures of -3, 0, 12, 0 and 9 gave a mean of 3.6. The older day alone gave a mean of 3 and a minimum of -3.
- ESLint passed on the changed backend JavaScript files. The Vite production build succeeded.

To repeat the integration check, start a disposable MongoDB replica set on loopback, set TEST_MONGO_PORT to its port and run `node server/integration/reports.js` from the project root. The script creates and drops a randomly named test database. It does not use Atlas credentials.

## Pending manual evidence

Compare a completed UTC day in station history with the matching station and date in both exports. Check that a date before collection began produces no downloaded file. Record the observed result and capture screenshots separately. These local checks do not establish live Atlas, deployment or browser acceptance results.
