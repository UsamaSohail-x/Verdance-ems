# Automatic alert checks

13 December 2026. Local development copy using a disposable MongoDB 8.0.17 replica set.

- Five focused tests passed. They checked strict above and below conditions, repeated breaches, missing data, recovery, later breaches and changes to rule configuration.
- A separate integration run used two Socket.IO clients, authenticated HTTP requests and a real test database. Both clients received alerts:changed when an alert opened and when the administrator acknowledged it.
- Repeating a sampling slot and subsequent high humidity readings left one incident. A viewer acknowledgement returned 403. The administrator received 200 and a repeat attempt returned 409. The viewer could see the acknowledgement time.
- A sample at the threshold closed the incident. Another breach created a second incident. Removing the test rule and committing the next sample closed the remaining alert.
- Targeted backend ESLint and the frontend production build passed.

The integration test used test identities and synthetic humidity readings. Browser acceptance and the student's Atlas data were outside this run.
