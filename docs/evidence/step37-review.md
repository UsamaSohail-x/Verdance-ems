# Step 37 - Focused quality and security review

Local working copy based on commit `7ce3c9c`. These results cover the changes in this patch. They exclude the live services, GitHub Actions and user acceptance testing.

## Findings and changes

- A successful sign-up previously released its rate-limit slot. Registration now counts every attempt separately from failed logins. The test creates 15 temporary viewers, checks that request 16 returns 429 and signs in as the first viewer. The test repository is in memory.
- A missing hosted API setting previously sent requests to the browser computer's loopback address. A hosted page now requires an HTTPS API URL ending in /api. A configuration message replaces the login form when this check fails. Localhost development retains its default. The check cannot tell whether a valid HTTPS domain belongs to the project.
- New station objects could trigger Leaflet movement on every reading. The map now follows coordinates and selection changes. Dialogs retain focus across re-renders, wrap Tab and Shift+Tab and return focus on close.
- Vercel configuration requests framing, base URL, object, form, MIME and referrer restrictions. The policy does not restrict all scripts. Verify deployed response headers after publication.

## Reproducible local results

Run from the repository root in PowerShell, with dependencies installed.

| Check | Result |
| --- | --- |
| `node --test test/auth.test.js test/deployment.test.js` (inside server) | 15 passed, 0 failed |
| `node node_modules/vitest/vitest.mjs run ui-tests/quality.test.jsx --no-color` | 6 passed, 0 failed |
| ESLint on changed JavaScript and JSX files, zero warnings allowed | Passed |
| `npm.cmd run build` then `node scripts/check-build.js` with VITE_API_URL set to https://api.example.invalid/api for this build only | Passed assets, SPA fallback and API setting checks |

The placeholder build exercises configuration only. Keep the real Northflank URL in Vercel. The UI tests use jsdom and a simulated Leaflet map. Check the actual pan and focus behaviour on a deployed browser during acceptance testing.

## Remaining limits

The IP counters reset when the process restarts, apply separately to each instance and may affect users on shared networks. Confirm proxy settings if the hosting path changes. Use a dedicated demonstration database for public access and keep development accounts and data separate. No migration is required by this patch.
