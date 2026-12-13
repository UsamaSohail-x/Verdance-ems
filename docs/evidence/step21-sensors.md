# Sensor management checks

Tested on 13 December 2026 using a development copy, Node.js 26.15.0 and a disposable MongoDB 8.0.17 single-node replica set on loopback. No Atlas credentials were used.

| Check | Observed result |
| --- | --- |
| Backend lint, Node tests and Vite production build | ESLint passed. 36 tests passed, 0 failed. The production build succeeded. |
| Legacy migration | Added a conflicting record to test rollback. The failed migration left the 13 previous group arrays intact. Removing that test conflict and retrying produced 25 sensors. |
| Sensor API | The server rejected viewer writes, duplicate sensors, unknown parent stations, malformed inputs and attempts to reassign a sensor. |
| Persistence | A renamed, paused sensor remained paused after a database reconnect. Repeating migration left an intentionally empty station empty. |
| Station lifecycle | A new station received its initial sensor. Removing the station removed its sensors. Seeding restored a removed original station with its three sensors. |
| Two local browser sessions | At Piccadilly Gardens an administrator added a water sensor, renamed it and paused it. After Refresh stations, a viewer saw the revised label and paused state with no edit controls. The administrator enabled and deleted the temporary sensor. Both sessions returned to three sensors after refresh. |

Run npm.cmd --prefix server run lint, npm.cmd --prefix server test and npm.cmd run build from the project root. For the separate MongoDB check, set TEST_MONGO_PORT to a disposable local replica set member's port and run npm.cmd --prefix server run test:mongo. The script creates and removes its own randomly named test database.

The browser test used two tabs on one computer. Atlas migration, separate computers, automatic updates and user acceptance require separate verification. This test covered sensor configuration. It did not validate real equipment or database-backed measurements.
