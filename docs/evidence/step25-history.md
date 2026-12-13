# Reading storage and history checks

13 December 2026. Focused development checks used a disposable local MongoDB 8.0.17 replica set. The database was separate from Atlas.

- Three Node tests passed with zero failures. They covered date limits, malformed inputs and withholding samples when persistence fails.
- The integration test verified that repeating a sampling slot did not increase counts, invalid readings were rejected and saved data survived a reconnect.
- Three readings with values 10, 14 and 21 gave hourly means of 12 and 21 and a weighted daily mean of 15. A sample just before midnight was excluded from the following day.
- The test checked the configured 48-hour raw and 190-day summary TTL indexes. It did not wait for expiry.
- A follow-up test connected the simulator to storage using the 13 demonstration stations. The initial test clock could predate newly inserted sensors. After setting the clock beyond their creation time, the check saved 18 sensor summaries and matched an AQI reading to the authenticated history result.
- Targeted backend ESLint and the Vite production build passed.

This stage covers stored station history. Atlas, browser acceptance, other charts, report exports and live broadcasts require separate verification.
