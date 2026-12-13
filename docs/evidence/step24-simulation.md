# Server simulation checks

13 December 2026. Checked in a development copy with simulated data.

- Six tests passed, zero failed, using node --test server/test/simulation.test.js test/latest-readings.test.js. Coverage includes availability, sensor status, deterministic time slots, invalid samples, recovery, stale data, concurrent capture prevention, two authenticated HTTP clients and frontend sensor matching.
- A temporary MongoDB 8.0.17 replica set supplied the 13 seeded sites and 25 configured sensors. The first capture returned 18 readings from the nine active stations. After pausing one reporting sensor, the next capture returned 17 and excluded its ID.
- Targeted backend ESLint and the Vite production build passed.

The two clients were HTTP test clients. This does not verify browser interaction, separate computers, Atlas, WebSocket delivery or historical persistence.
