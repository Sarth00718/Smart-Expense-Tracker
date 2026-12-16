# Smart Expense Tracker

Personal finance workspace for INR. React 18, Vite, Tailwind, Radix Dialog, MUI, Framer Motion and Recharts run in the client. Express and Mongoose serve the API. Each signed-in person owns their own records. The source includes no live credentials, accounts, production data or preinstalled dependencies.

## First run

Use Node 22 or 24 with npm 10 or later, and MongoDB 7 or later. Node 24 and MongoDB 7.0.14 were used for local verification. Keep the original ZIP and private configuration separate. Unpack the new folder next to the original. Start with a disposable database. Avoid merging older UI modules over the new ones.

1. Open the extracted folder in VS Code. Install both lockfiles from the project root.

```sh
npm ci --prefix server
npm ci --prefix client
```

2. Start a local MongoDB instance. With Docker Desktop, one option is

```sh
docker run --name smart-expense-local -p 127.0.0.1:27071:27017 -d mongo:7.0
```

3. For a fresh local run, create a new private server/.env only in this extracted copy. Supply these variables using your local secret manager or editor. Keep any original files intact. Never copy an example over an existing file.

| Server variable | Local setting |
| --- | --- |
| MONGODB_URI | mongodb://127.0.0.1:27071/smart_expense_dev |
| JWT_SECRET | A private, randomly generated test secret of at least 32 characters. Use a different secret in each environment. |
| PORT | 5000 |
| NODE_ENV | development |
| CLIENT_URL | http://localhost:3000 |
| ALLOWED_ORIGINS | Optional comma-separated list of exact additional origins |

4. The client defaults to http://localhost:5000/api. For another backend, set VITE_API_URL in the new private client/.env before building. Every VITE_ value is public. No third-party integration is required to use email registration, transactions, reports or planning.

5. In terminal one, start the API. Development mode builds missing indexes automatically on the local database.

```sh
cd server
npm run dev
```

6. In terminal two, start the frontend.

```sh
cd client
npm run dev
```

7. Open http://localhost:3000 and create a test account. Check http://localhost:5000/api/health for database readiness. Add a budget, record an expense, then select its category on Overview to verify the filtered entries. For a production-style local preview use npm run build then npm run preview from client after stopping the development web server.

## Integrations and existing configuration

Use your existing approved deployment secrets when switching an environment to the new code. Preserve their names. The tests and browser runner are designed for a clean source copy without real configuration.

- The API reads JWT_EXPIRE, GROQ_API_KEY, FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY if configured. Keep all private keys on the server.
- Firebase client options retain VITE_FIREBASE_API_KEY, VITE_FIREBASE_AUTH_DOMAIN, VITE_FIREBASE_PROJECT_ID, VITE_FIREBASE_STORAGE_BUCKET, VITE_FIREBASE_MESSAGING_SENDER_ID and VITE_FIREBASE_APP_ID. Use the corresponding server project and authorized sign-in origins. The backend now requires a verified Firebase ID token and verified email. Previously stored raw Firebase sessions may require a fresh sign-in.
- The assistant uses server totals. Configured Groq calls include the question, monthly totals and top category. A provider failure shows local facts. Messages and removed conversations are retained in MongoDB. Removing a conversation hides it from the active list.
- Receipt OCR runs through Tesseract.js. Stage the English language data and test its cache, filesystem permissions and memory budget before enabling receipt traffic. Uploads use memory. Use PNG or JPEG up to 5 MB. The separate base64 endpoint is also limited by the 2 MB JSON parser.
- Voice entry requires browser support and microphone permission. Users can also type a transcript. Both input methods open a draft for review.
- Passkeys remain disabled. Remote session revocation is unavailable. Password changes invalidate older sessions. Sign-out clears the current session on the device.
- The original unscoped offline queue remains isolated. Never replay it across accounts. Reconcile any unsynced items manually with the owner before retiring old browser data. The new queue stores only supported create drafts in account-specific browser storage. Existing edits and deletes need a connection. On a shared device use separate browser profiles. Do not clear storage before confirming pending items synced.

## Run verification

Use a clean extract without real .env files. Start a disposable local MongoDB on 127.0.0.1 port 27071 as above. TEST_MONGO_PORT overrides the port. API integration tests use a random database on that loopback server, a separate Node process on port 5091 and synthetic credentials.

```sh
npm run lint --prefix server
npm test --prefix server
npm run integration --prefix server
npm run lint --prefix client
npm test --prefix client
npm run build --prefix client
```

For the complete browser run, use Linux or WSL with Python 3.12, bash, curl, Node and the same test database. Keep ports 3000 and 5000 free.

```sh
python -m pip install playwright
python -m playwright install --with-deps chromium
bash tests/browser.sh
```

The runner builds a temporary local client, creates a fresh database under a random test name, starts both services and removes that test database on exit. Screenshots and synthetic exports go to tests/output. Set TEST_BROWSER to an existing Chromium executable if needed. See .github/workflows/ci.yml for the automated configuration. Never point the runner at a deployed server.

## Deployment and rollback

1. Take an encrypted database snapshot and record the running release versions. Restore to a private staging database. Verify per-user totals, transaction counts, sampled dates and indexes before the upgrade. Keep the old app and configuration available for rollback.
2. Deploy initially with a staging connection. Set NODE_ENV to production, configure CLIENT_URL and ALLOWED_ORIGINS as exact trusted HTTPS origins, and confirm the client build uses the staging API. Do not use a wildcard Vercel domain.
3. From server run npm run indexes for a read-only index comparison. Inspect missing or conflicting definitions on the staging copy. With approval for the target database, run npm run indexes -- --apply to create declared indexes. Run the comparison again. The script never drops indexes. In production the API requires both per-owner operation indexes before accepting traffic. Restart after index creation. The existing rupee values, date fields and document IDs need no bulk migration.
4. Run npm start in server. Check /api/health for readiness and /api/health/ping for liveness. Deploy the built client/dist and keep the supplied Vercel SPA rewrites. Use HTTPS. Validate direct links, PWA updates, sign-in and sign-out, OCR, provider outage, downloads and cross-account isolation on staging. Confirm proxy IP handling and rate limits. The default limiter is per process. Plan shared rate limiting before horizontal deployment.
5. Review the scheduler separately. In server, npm run schedule only counts due schedules. npm run schedule -- --apply posts actual transactions. Enable a single controlled daily worker only after a staging rehearsal and approval. Use Asia/Kolkata calendar days. Each run examines up to 500 due schedules. Monitor failed counts and backlog. Existing isRecurring flags never activate posting. A missed active schedule posts one outstanding occurrence and advances to the next future date. Paused intervals are skipped on resume. Monthly dates clamp to month end then return to the original day where possible. Stopping is final.
6. Before rollout, review dependency advisories, backups, access controls, latency and error thresholds. Move traffic gradually and monitor retries, database load, 401/409/429/503 responses, scheduled posting and conflicting drafts. Never collect financial descriptions or tokens in telemetry.
7. For rollback stop the worker, pause changes and capture a fresh snapshot. Restore the prior application pair and original private configuration. Leave additive indexes and fields in place. Reconcile new custom categories with legacy enum restrictions before editing those transactions in the old version. Restore backups to a separate database and reconcile newer records before any traffic switch. Do not blindly replace a live database.

See API.md for the endpoint contract and Verification.md for test outcomes, assumptions and outstanding checks.
