# Verdance account checks · 13 December 2026

Development evidence from a separate copy of commit 0aedc9e with the Step 15 patch. This is a local check, not a deployed run, GitHub Actions result or participant study. Re-run on the development machine and record the eventual commit separately.

| Activity | Observation |
|---|---|
| Clean installation with npm ci in server | 211 packages installed. npm reported a legacy proxy configuration warning, the ESLint 9 support warning and a bcrypt install-script advisory. The native bcrypt hash and compare operations ran successfully. |
| npm run lint in server | ESLint passed for backend source, test, integration and script directories. This does not cover JSX. |
| npm test in server | 24 passed, 0 failed, 0 skipped. Includes 13 foundation tests and 11 account tests with an isolated user store, reduced bcrypt cost, real JWT verification and Supertest. |
| Separate integration/mongo.js run | Passed using a disposable local MongoDB 8.0.17 process with production bcrypt cost 12. Checked unique email, stored hash, persisted profile after reconnect, admin denial and token revocation. No Atlas credentials were used. |
| npm run build at frontend root | Vite 5.4.11 production build passed on Node 26.15.0. |
| Manual browser check in the test copy | Registered a disposable Public Viewer. The overview loaded. Changed the name in Settings, signed out, signed back in and observed the new name. Reloading the protected overview returned to sign-in as designed. |

## Recheck after applying the patch

Run the commands in server/README.md. Verify that the development Atlas database permits creation of the users collection and email index. Register one fictitious account with a new test password. In Compass check for a Public Viewer role and passwordHash without a password field. Keep the hash, tokens, private files and connection details out of evidence. Verify incorrect and correct login, edit the display name, sign out, then sign back in to check persistence. Record the date, commit, observations and any failures.

Only accounts are migrated. Environmental readings and station edits still use the prototype. Old browser-only credentials are removed for the current origin, without uploading them. The signing-key generator was tested twice on a private test file and the second run left the file unchanged.
