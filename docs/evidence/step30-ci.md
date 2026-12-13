# Step 30 — Continuous integration

The workflow in `.github/workflows/ci.yml` is configured for pushes to main, pull requests targeting main and manual runs. Its single job has read-only repository access and a 15-minute timeout. No Atlas URI, application JWT secret or hosting token is required.

## How the checks work

1. Node 26 installs both lockfiles using `npm ci` and `npm --prefix server ci`.
2. ESLint checks the React project and server separately. The frontend also checks JSX, React hook rules and dependencies. Warnings fail the frontend check.
3. Node runs the backend tests. Separate steps exercise frontend data processing, React screens with mocked HTTP and a local Socket.IO server with independent clients.
4. `npm --prefix server run test:integration` starts a disposable, single-member MongoDB 8.0.17 replica set on loopback. Transactions need a replica set. Five suites use random test databases. The runner stops the instance in a finally block. The first run may need to download the MongoDB executable. No development database is needed.
5. Vite builds with a deliberately invalid public API hostname. The output check looks for the bundle, CSS, API setting and routing rules for direct links. It does not send traffic to that hostname. Build again with the actual backend URL for a deployment.

Continuous integration checks a proposed change. Continuous deployment releases a successful change to a running environment. This workflow performs CI only. It has no publishing step.

## Local verification

On 14 December 2026, the workflow's npm commands were checked locally on Windows with Node 26.15.0. The database step ran separately using a cached MongoDB executable. These are local results.

| Check | Result |
| --- | --- |
| Clean installs and both ESLint commands | Passed |
| Backend | 53 passed |
| Frontend data | 7 passed |
| React UI | 12 passed |
| WebSocket | 5 passed |
| Database integration, counted separately | All 5 scripts passed |
| Vite and output checks | Build succeeded in 8.36 seconds. Assets, routing and configured URL passed. |

The 77 automated test cases exclude the five database scripts. npm reported deprecation warnings for ESLint 9, Recharts 2 and whatwg-encoding. Review upgrades separately with regression tests.

The first lint run identified unused imports, an unnecessary escape in the login redirect expression and two hook warnings. The fixes preserve the redirect restriction, settings storage keys and stale alert request protection. The first synchronous integration runner timed out after one suite. Waiting asynchronously for each child process allowed all five suites to finish.

## Hosted evidence still needed

After an approved push, open GitHub Actions, select Verdance CI and open the run for the submitted commit. Record its URL, commit, date and outcome. Capture the job summary and expand the test steps to show the counts. If a job fails, retain its log and link the corrective commit and subsequent run. A local run cannot establish success on the GitHub-hosted runner.
