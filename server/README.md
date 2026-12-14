# Verdance API

The API manages registration, login, profile changes, revocation and shared monitoring stations and sensors. Node.js simulates current readings. Use fictitious accounts and separate test passwords. Keep the original .env private.

## Hosted demonstration preparation

Keep local development in verdance_dev. Use a separate Atlas user with readWrite limited to verdance_demo on the same cluster for the hosted application. Run `git check-ignore server/.env.demo` at the repository root before creating this private file. It should print the file path.

Create `server/.env.demo` with these three settings. Replace the host and the password value, keeping the literal marker in the URI. Do not put a password in the URI.

```dotenv
MONGODB_URI=mongodb+srv://verdance_hosted:<db_password>@<cluster-host>/?retryWrites=true&w=majority
MONGODB_PASSWORD="replace-locally"
MONGODB_DB=verdance_demo
```

Run `npm.cmd --prefix server run seed:demo` locally for the initial inventory. Expect 13 stations and 25 sensors. This command restores any missing seeded stations so keep it out of the start command. Accounts, readings and alert rules start empty. Development commands continue to target verdance_dev.

### Northflank Sandbox

Use one combined service for the API, connected to the main branch. Use the Dockerfile at `/server/Dockerfile` with build context `/server`. The image only copies production dependencies and server source. Leave the start command as the image default. Use one instance with a public HTTP port of 8080. Northflank terminates TLS. The same public HTTPS host handles API and WebSocket connections. The frontend VITE_API_URL must end in /api.

Set runtime variables for the three demo connection settings above, a new JWT_SECRET of 64 random hexadecimal characters, and CLIENT_ORIGIN matching the exact Vercel origin without a trailing slash. Use the raw database password without dotenv quotes. Do not add these as build arguments. The image supplies NODE_ENV=production and PORT=8080. Northflank injects NF_PROJECT_ID. The API trusts only the last hop for client addressing behind Northflank's public ingress.

Check liveness at /api/health and database readiness at /api/ready. If the database is unreachable, inspect Atlas access and the service logs. In the running service terminal, the following optional command contacts an external IP echo service over HTTPS to display the current outbound IPv4 address. It sends no application credentials.

```sh
node -e "require('node:https').get('https://checkip.amazonaws.com',{family:4},r=>r.pipe(process.stdout))"
```

Add only the observed IPv4 address in Atlas. A shared address may change or differ for traffic to Atlas. Recheck after restarts or redeploys, remove obsolete entries and verify /api/ready again. The free plan cannot guarantee a fixed source IP. Do not open Atlas to all addresses. Dedicated egress is a paid option.

After registering your own demo account through the hosted frontend, an authorised operator can run `npm.cmd --prefix server run admin:demo -- grant` locally. Confirm the account email, matching ID from verdance_demo and the role change. Use `revoke` to remove access. These tools do not run on the hosted server.

## Local setup

Use Node.js 26 to match the CI workflow. Open PowerShell at the repository root. If both lockfiles are already installed, skip the dependency installation command below.

```powershell
git check-ignore server/.env
npm.cmd --prefix server ci
if (!(Test-Path server/.env)) { Copy-Item server/.env.example server/.env }
code server/.env
```

The first command must print server/.env. If it does not, fix the ignore rule before creating a file with credentials. If the code command is unavailable, open server/.env from the VS Code Explorer. The server has its own lockfile. Install dependencies at both the root and in server on a clean checkout.

## Private settings

1. In Atlas, open the cluster and choose Connect, Drivers, Node.js. Find the host after the @ and before the next slash. Copy only the host, including .mongodb.net. Do not include the scheme, @ or slash.
2. In server/.env, replace <cluster-host> with that host. Replace verdance_dev before the colon with your actual Atlas database username if it differs. Keep the literal marker <db_password> inside MONGODB_URI. Leave the database path empty before the question mark. The database name comes from MONGODB_DB.
3. Replace replace-locally in MONGODB_PASSWORD with the raw database user's password, inside quotes. Use a quote style that does not occur in the password. The server encodes this password once. Do not use your Atlas account password. Never put secrets in the frontend, a command, Git, chat or a screenshot. Only the public API address may use the VITE_ prefix.
4. Save the file privately and close the editor tab before capturing any evidence. The root .env.example is optional reference. The client already defaults to the correct local API URL.

5. Run `npm.cmd --prefix server run init:secret` from the root after setting up the private database configuration. This appends a random 32-byte signing key only if the setting is absent. Never share server/.env. On hosting, configure an independent 64-character random hexadecimal JWT_SECRET privately.

## Account behaviour

Use the same 127.0.0.1 origin for both the API and Vite. Register on /register with a disposable email address and a unique test passphrase (15 characters minimum, at most 72 UTF-8 bytes). Existing browser accounts are removed on startup. There is no migration of old passwords. New accounts start as Public Viewer. No web request can set roles. Do not edit a live user to test authorisation. Tests exercise both role paths with isolated fixtures.

The server uses a unique normalised email, bcrypt cost 12 and a 15-minute signed bearer token. Roles come from the current database record. Logging out increments the account session version and invalidates all issued tokens. The UI keeps its token in memory, so refresh requires sign-in. Another open tab can still display its local prototype until the next protected request or expiry. Only own profile name, organisation, phone and bio are editable. Email changes, password recovery, external delivery and two-factor authentication are unavailable.

| Request | Expected result |
|---|---|
| POST /api/auth/register | 201 and viewer session, invalid fields 400, duplicate 409 |
| POST /api/auth/login | 200 and session or generic 401 |
| GET /api/me | Own safe profile or 401 |
| PATCH /api/me | Own updated profile, rejects role and email changes |
| POST /api/auth/logout | 204 and all previous sessions revoked |
| GET /api/admin/account-count | Administrators only, returns count, viewer receives 403 |

Each server process keeps two separate per-IP limits in memory. In 15 minutes, registration allows 15 attempts including successes, while login allows 15 failures. Each further attempt on that route receives HTTP 429 until the window resets. A restart clears these counters. Reassess trusted proxy configuration, common networks, distributed limiting and production HTTPS before deployment. Tokens in memory still require protection against injected scripts. Limit database scope to the development database. The server needs permission to create the users collection and unique email index.

## Local administrator provisioning

Only the development database operator should run this command. There is no role management route or registration option. Register a separate test account that you control and keep another Public Viewer for permission tests. Email addresses are not verified, so do not grant access on the strength of a claimed email alone.

1. Sign out of the test account. Open the development cluster in Compass. In verdance_dev, open users and locate the exact account you created. Copy only the 24 hexadecimal digits inside its _id. Keep this information private.
2. From the repository root run `npm.cmd --prefix server run admin -- grant`. Use the application's test email and matching _id, never the Atlas credentials. Confirm the role change by typing GRANT or press Enter to cancel.
3. Sign in again. Check Settings > Account. The new role should be Environmental Administrator. The operator script invalidates existing tokens. Previously open pages may show stale information until the next protected request.
4. To remove that access use `npm.cmd --prefix server run admin -- revoke` with the same account details and type REVOKE. Sign in again to verify Public Viewer.

The command targets only the existing viewer or administrator on verdance_dev outside production. It never creates accounts. Keep server/.env private and restrict access to the development machine. The server enforces the admin-only account count endpoint.

## Checks

For all five database integration suites, run `npm.cmd --prefix server run test:integration` after installing both lockfiles. This command starts and stops a temporary local replica set and sets TEST_MONGO_PORT for the child processes. The individual commands below are for focused testing with a separate disposable instance.

From the project root run each command separately. Stop at the first failure.

```powershell
npm.cmd --prefix server run lint
npm.cmd --prefix server test
npm.cmd run build
npm.cmd --prefix server start
```

Default tests use an isolated user store, real bcrypt at reduced test cost, real JWT verification and HTTP requests. They can pass without Atlas. The separate npm run test:mongo script requires TEST_MONGO_PORT for a disposable MongoDB replica set on 127.0.0.1 with transactions enabled. It uses production hashing cost, creates a randomly named test database, reconnects, verifies persistence and removes only that database. It never loads .env. Keep the server terminal open. After Account service ready appears, open a second terminal at the same root and run:

```powershell
npm.cmd --prefix server run check:live
npm.cmd run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

Stop an older Vite process with Ctrl+C in its own terminal first if it occupies port 5173. Visit http://127.0.0.1:5173/src/services/check.html to test a direct browser request through the frontend service module. Use 127.0.0.1 consistently. The page is a Vite development resource and is not included in the default dashboard build.

- GET /api/health on port 5000 returns 200 when Express can answer.
- GET /api/ready returns 200 only when the selected MongoDB connection answers a ping. HTTP 503 means API up, database unavailable. A ping does not prove write access.
- A browser request from another origin returns 403. CORS does not grant authorisation. Account routes have separate token and role checks.
- A fresh connection can take a moment. An initial failure retries after 15 seconds. Check your current IP access entry, host and database user. Restart after changing .env. Do not allow every IP or disable TLS.
- If the page fails but the terminal passes, verify the exact origin, VITE_API_URL and Vite port. A 503 will be shown separately from a browser/network failure.

Keep a redacted record of date, revision, Node version, test totals, build outcome and live check. Record failures too. Stop both processes with Ctrl+C. Review git status --short --untracked-files=all before staging. Include the lockfile and placeholders only. Never stage server/.env. Do not push or deploy.

## Why these files are separate

src/app.js creates the Express application so HTTP tests can run without connecting to Atlas. src/index.js starts the HTTP server and manages database retries and shutdown. src/config.js validates the server settings. src/readiness.js performs the ping. scripts/check-live.js tests local HTTP and the allowed-origin response. The client check verifies actual browser behaviour. The same HTTP server hosts Socket.IO.

## Monitoring stations

For a fresh development database, run `npm.cmd --prefix server run seed:stations`. The script accepts only verdance_dev outside production. It inserts missing examples in monitoringstations, leaving existing IDs untouched. Rerunning it restores deleted examples. It never clears the collection. A station code such as VD-AQ-101 serves as the unique MongoDB _id and the browser receives it as id.

All routes require a current bearer token. Any signed-in user can read the network. The API checks the user's current administrator role for each write.

| Method and path | Result |
| --- | --- |
| GET /api/stations | Shared list |
| GET /api/stations/:id | One station |
| POST /api/stations | Create with id, name, area, setting, lat, lng, groups and status |
| PATCH /api/stations/:id | Change one or more editable fields, keeping the code fixed and editing sensors separately |
| DELETE /api/stations/:id | Remove the station and its sensors unless a rule depends on them |

Use Refresh stations in Monitoring Locations to retrieve another session's changes. An administrator editing an older copy can overwrite changes to the same fields. Resolve this by refreshing before editing. The API rejects unknown properties, duplicate groups, out-of-range coordinates and invalid station codes. Duplicate codes return 409.

## Simulated sensors

For a Step 19 database, stop the old API. Run `npm.cmd --prefix server run migrate:sensors` once from the project root, then start the new API. This command is restricted to verdance_dev outside production. For a fresh database, seed:stations already creates the initial sensors.

The migration creates a unique index on stationId and group. Within a transaction it converts each stored station group to one enabled sensor, then removes the old groups array. The original 13 sites yield 25 sensors. Names, coordinates, station status and simulation profiles stay on the station. Subsequent runs skip converted stations, including ones with deliberately deleted sensors. A duplicate aborts all conversions in that transaction. The previous API expects stored groups, so keep the new API after migration. Git tracks code only.

A simulated sensor covers one category, such as temperature and humidity. Its MongoDB ID stays constant when renamed or paused. Station responses include the full sensor list and a groups array derived from enabled sensors. A station can have zero enabled sensors and still be managed.

| Method and path | Access | Operation |
| --- | --- | --- |
| GET /api/sensors?stationId=VD-AQ-101 | Signed in | List sensors. Omit the filter for all stations |
| GET /api/sensors/:id | Signed in | Read one sensor |
| POST /api/sensors | Administrator | Supply stationId, group, label and enabled |
| PATCH /api/sensors/:id | Administrator | Change label or enabled |
| DELETE /api/sensors/:id | Administrator | Remove one simulated sensor |

Sensor types are air, water, climate and noise. A paused sensor retains its type at that station. Creating a duplicate returns 409. Changes to the station or category of an existing sensor are rejected. A transaction protects station creation and removal and prevents concurrent sensor additions leaving orphans. Use Atlas or a replica set for these operations.

In Monitoring Locations, select a station and choose Manage sensors or View sensors. Refresh stations retrieves changes from another session. The server samples enabled sensors at active stations. Pausing a sensor stops new measurements while retaining its stored history.

## Shared alert rules

Open Settings > Notifications. Signed-in users can read the shared rules and administrators can add, edit, pause, resume or remove them. Existing display thresholds are personal. Shared thresholds are simulation settings only. The simulator checks enabled rules on each new batch.

GET /api/alert-rules returns rules and the supported metrics and input ranges per sensor category. GET /api/alert-rules/:id retrieves a rule. POST accepts sensorId, metric, operator (gt or lt), threshold, severity (info, warning or critical) and enabled. PATCH by ID can change the comparison, threshold, severity or enabled state. DELETE by ID removes the rule.

MongoDB stores alertrules with the authenticated creator ID. A unique index prevents duplicate conditions for one sensor even when severity differs. A paused rule still references its sensor. Deleting a linked sensor or station returns 409 until the rule is removed. This preserves shared configuration during station maintenance.

Run the focused tests with node --test server/test/rules.test.js. For the separate integration test, set TEST_MONGO_PORT to a disposable local MongoDB replica set port and run npm.cmd --prefix server run test:rules. The test uses a randomly named temporary database. No development credentials are needed.

## Current simulated readings

After database and index setup, one simulator per Node process loads the current station and sensor configuration from MongoDB. It samples immediately and every 30 seconds by default. Optionally set SIMULATION_INTERVAL_SECONDS to an integer from 10 to 3600 in the private server configuration and restart. Run a single API instance for this development stage.

GET /api/readings/latest requires a bearer token. It serves one shared batch with a UTC sampledAt timestamp, simulated flag, intervalMs, rejected count and readings. Each row contains stationId, sensorId, group and numeric values. Input limits are shared with the rule configuration. Captures never overlap. An unavailable or expired batch gives HTTP 503. The simulator skips paused sensors and sites that are offline, under maintenance or not yet installed. A configuration change is reflected on the next capture.

Signed-in clients receive each committed batch over Socket.IO. They match each row to its configured sensor and display the actual sample timestamp. Refresh stations retrieves configuration edits made in another session. The simulator uses the existing seeded formulas with UTC weather and a separate random stream for each sensor. The indices are demonstration values only.

The latest snapshot is exposed only after the database transaction commits. The API serves this snapshot from memory. The same transaction evaluates enabled rules and records alert changes.

## Stored history

The readings collection stores one validated simulated batch per sampling slot. The slot start is its unique _id. A transaction writes the batch and increments per-sensor UTC hour summaries in readinghours together. On a repeated slot, the original batch is returned without counting it twice. Indexes are created at startup. This requires MongoDB transactions on Atlas or a replica set.

TTL indexes make raw batches eligible for removal after 48 hours and hourly summaries after 190 days. Cleanup is asynchronous. The summary period covers two consecutive 90-day windows. History starts when collection begins. No readings are invented for downtime or previous dates.

Signed-in users can call GET /api/readings/history with sensorId, metric, from, to and optional bucket. Supply inclusive UTC dates as YYYY-MM-DD. The daily limit is 90 dates and the hourly limit is seven. Each populated bucket returns start, count, min, max and average. Daily means divide total sums by total counts. Paused sensors retain their history. Removing a sensor removes the lookup for its ID. Its stored data expires on the same schedule and is never assigned to a replacement sensor.

In Monitoring Locations, select a station. Stored history shows the primary metric of each sensor. Select a one-day period for hourly values or a longer one for daily means. Refresh history requests a new snapshot. Dashboard trends, reports and exports use GET /api/readings/summary. This authenticated endpoint returns hourly totals for the current and preceding two UTC days and daily totals for earlier dates within the 190-day window. The client replaces recent totals using ?recent=1 after a new batch. Missing observations are not backfilled.

Run node --test server/test/history.test.js for focused tests. For the separate integration check, set TEST_MONGO_PORT to a disposable local MongoDB replica set port and run npm.cmd --prefix server run test:history. The script creates and removes its own random test database.

## Live readings

Run npm.cmd ci at the project root and npm.cmd --prefix server ci to install both lockfiles. Start both applications as before. The socket connects to the origin of VITE_API_URL using the default /socket.io/ path. CLIENT_ORIGIN must match the exact browser origin. Use WebSocket upgrades and HTTPS in deployment.

Only WebSocket transport is enabled. The existing in-memory JWT is passed in the Socket.IO authentication payload. The server verifies it against the current account on connection and checks account versions before each batch. Expired sessions disconnect. Logout or an administrator role change blocks subsequent delivery. The client closes the socket on sign-out. No credentials belong in the URL.

On connection, a client receives the latest available committed batch. A successful capture sends readings:batch. A failed capture sends readings:unavailable and the UI clears stale values. After a transport interruption the client reconnects and receives the newest snapshot. It does not replay every missed event. Stored history still uses HTTP. Use one backend process while the simulator and socket connections are local to one process.

Run npm.cmd run test:socket at the project root. To check the UI, sign in with different accounts in two browser sessions and compare the Server sample timestamps and recent readings. Stop the API briefly, restart it and check that both dashboards reconnect within the session lifetime. No page refresh should be needed.

## Automatic simulated alerts

An enabled rule checks its own sensor and metric. Above and below are strict comparisons. The first breach opens a document in alerts. A unique partial index allows one open alert per rule. The opening value and threshold remain fixed in the log. Acknowledging an alert records the administrator and time without closing it. The next valid reading within the threshold closes it. A subsequent breach opens a new incident.

Without a measurement, an open alert stays open. When a rule is paused, removed or edited, the next new batch retires the previous condition. A revised rule that is already exceeded may then open a new alert. Closed records expire after approximately 190 days.

GET /api/alerts requires authentication and returns all ongoing incidents plus up to 200 closed records ordered by opening time. PATCH /api/alerts/:id/acknowledge requires administrator privileges. No alert deletion endpoint is exposed. The read and unread controls affect only this account in this browser. They have no effect on the shared lifecycle.

After commit, alerts:changed tells authorised WebSocket clients to fetch the authenticated log. Clients also fetch it on reconnection. The alert feed starts empty until a configured demonstration rule is exceeded. No email or SMS is sent.

Run node --test server/test/alerts.test.js for the focused tests. For the separate integration test, install dependencies in both directories, set TEST_MONGO_PORT to a disposable local replica set port and run npm.cmd --prefix server run test:alerts.
