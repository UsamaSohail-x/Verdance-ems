# Station management checks

Development copy tested on 13 December 2026 using Node.js 26.15.0 and disposable local MongoDB 8.0.17. The checks used a copy of the project including the administrator provisioning changes. No Atlas accounts or data were used for these tests.

| Check | Observed result |
| --- | --- |
| Server ESLint | Passed |
| Node test runner | 30 passed, 0 failed, including 6 station tests |
| MongoDB integration script | Inserted 13 stations, preserved an edit on repeat seed, rejected a duplicate and verified edits after disconnect and reconnect. Deletion returned the list to 13. |
| Vite production build | Passed |
| Two signed-in browser tabs | Both began with 13 records. The administrator created VD-AQ-110, renamed it Park Test Revised and selected Maintenance. After Refresh stations the viewer saw the change and had no management controls in the station details. Deleting the temporary record and refreshing returned both lists to 13. |

Reproduce with the backend lint and test scripts and the root build script. For the MongoDB test, set TEST_MONGO_PORT to the port of a disposable local MongoDB instance and run the server test:mongo script. The integration script uses a randomly named test database on loopback, then drops that test database. Never supply Atlas credentials to this test.

The browser check used two tabs on one computer and manual refresh. It does not establish WebSocket delivery, separate-computer operation, production readiness or user acceptance. The development Atlas run remains a separate check.
