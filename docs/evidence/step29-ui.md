# Step 29 — Frontend regression tests

Run `npm ci` at the project root followed by `npm run test:ui`. Vitest runs the React components and router in jsdom. React Testing Library fills fields and clicks controls. The test file supplies HTTP responses and replaces the socket connection so the suite runs without Atlas, credentials or a running server.

## Defect and fix

With the first eight scenarios, seven passed. A successful HTTP response missing the summary rows caused a rendering exception. The portal displayed its generic error boundary instead of the history retry control. The history hook now checks summary metadata, row counts, totals and extrema before caching either a full or recent response. It discards failed history and offers Retry.

## Observations

After a clean dependency install on Windows with Node 26.15.0, Vitest 3.2.6 passed all 12 cases in 5.91 seconds. The Vite production build succeeded in 7.30 seconds.

| Scenarios | Observed result |
| --- | --- |
| Protected reports route and obsolete credentials | The sign-in page opened and the old storage entries were removed. |
| Login validation and rejection | Missing fields prevented submission. A rejected request left the form usable. |
| Registration retry | Mismatched confirmation blocked submission. The form recovered from a connection failure and displayed the next server error. The request omitted role and confirmation. |
| Viewer access and logout | The requested page opened without rule creation controls. The session remained out of storage and logout returned to sign-in. |
| Administrator access | Add rule opened the sensor selector. |
| Protected request returning 401 | Private content disappeared and sign-in was requested. |
| Station loading failure | Retry recovered without a second login. |
| Three history failures | Missing rows, incomplete statistics and a lost connection each recovered through Retry. |
| Two report cases | Empty selection showed an explanation. A recorded sample triggered a simulated CSV download with the expected filename and content type. |

These tests exercise frontend behaviour with controlled responses. They do not establish backend permissions, real network availability, browser layout, actual disk downloads or user acceptance. Keep the separate integration and manual evidence for those claims.
