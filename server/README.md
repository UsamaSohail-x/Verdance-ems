# Verdance · Step 13

This adds a local Express API and a read-only MongoDB ping. It does not create collections, seed data, change the existing dashboard or authenticate application users. The original frontend still stores demo credentials in the browser. Do not use a real password on its login or registration pages.

## Local setup

Use a recent Node.js LTS version, preferably 24. Open PowerShell at the Verdance-Dev root. Keep the existing frontend dependencies. Run these commands only after applying the patch.

```powershell
git check-ignore server/.env
npm.cmd --prefix server install
if (!(Test-Path server/.env)) { Copy-Item server/.env.example server/.env }
code server/.env
```

The first command must print server/.env. If it does not, fix the ignore rule before creating a file with credentials. If the code command is unavailable, open server/.env from the VS Code Explorer. This first installation creates server/package-lock.json. Review and commit that lockfile with the server code later. Use npm ci for subsequent clean installations.

## Private settings

1. In Atlas, open the cluster and choose Connect, Drivers, Node.js. Find the host after the @ and before the next slash. Copy only the host, including .mongodb.net. Do not include the scheme, @ or slash.
2. In server/.env, replace <cluster-host> with that host. Replace verdance_dev before the colon with your actual Atlas database username if it differs. Keep the literal marker <db_password> inside MONGODB_URI. Leave the database path empty before the question mark. The database name comes from MONGODB_DB.
3. Replace replace-locally in MONGODB_PASSWORD with the raw database user's password, inside quotes. Use a quote style that does not occur in the password. The server encodes this password once. Do not use your Atlas account password. Never put secrets in the frontend, a command, Git, chat or a screenshot. Only the public API address may use the VITE_ prefix.
4. Save the file privately and close the editor tab before capturing any evidence. The root .env.example is optional reference. The client already defaults to the correct local API URL.

## Checks

From the project root run each command separately. Stop at the first failure.

```powershell
npm.cmd --prefix server run lint
npm.cmd --prefix server test
npm.cmd run build
npm.cmd --prefix server start
```

The automated tests inject fake database responses. They can pass without Atlas. Keep the server terminal open. After MongoDB connected appears, open a second terminal at the same root and run:

```powershell
npm.cmd --prefix server run check:live
npm.cmd run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

Stop an older Vite process with Ctrl+C in its own terminal first if it occupies port 5173. Visit http://127.0.0.1:5173/src/services/check.html to test a direct browser request through the frontend service module. Use 127.0.0.1 consistently. The page is a Vite development resource and is not included in the default dashboard build.

- GET /api/health on port 5000 returns 200 when Express can answer.
- GET /api/ready returns 200 only when the selected MongoDB connection answers a ping. HTTP 503 means API up, database unavailable. A ping does not prove write access.
- A browser request from another origin returns 403. CORS does not grant authorisation. The only published routes in this step are readiness and health.
- A fresh connection can take a moment. An initial failure retries after 15 seconds. Check your current IP access entry, host and database user. Restart after changing .env. Do not allow every IP or disable TLS.
- If the page fails but the terminal passes, verify the exact origin, VITE_API_URL and Vite port. A 503 will be shown separately from a browser/network failure.

Keep a redacted record of date, revision, Node version, test totals, build outcome and live check. Record failures too. Stop both processes with Ctrl+C. Review git status --short --untracked-files=all before staging. Include the lockfile and placeholders only. Never stage server/.env. Do not push or deploy.

## Why these files are separate

src/app.js creates the Express application so HTTP tests can run without connecting to Atlas. src/index.js starts the HTTP server and manages database retries and shutdown. src/config.js validates the server settings. src/readiness.js performs the ping. scripts/check-live.js tests local HTTP and the allowed-origin response. The client check verifies actual browser behaviour. The HTTP server can later host Socket.IO without running a second API process.
