# Smart Expense Tracker · Verification report

16 December 2026 · Local release candidate

## Release decision

Ready for private staging review. The finance and account workflows passed local checks on disposable data. No live database, hosting account, provider or production worker was used. A production launch still needs a staging rehearsal with the intended configuration, provider and device testing, dependency review, backup verification and operational sign-off.

The supplied ZIP copies matched byte for byte before work and again at packaging. The original client/.env and server/.env stayed inside the untouched input archives. The working tree excluded those files and Git history. Private configuration is omitted from the deliverable. Deployment keys and live database records were never changed.

## What changed and how to reproduce it

| Area and source | Original behavior | Change and verification |
| --- | --- | --- |
| IncomeContext and DashboardHome → client/src/components/forms/ExpenseForm.jsx | Creating income through the income screen referenced an undeclared optimistic row. The dashboard had a second path. | Both entry points use the same write function. Confirmed saves refresh totals. Rejected saves retain editable input. Browser tested both entry points, editing, deletion, Escape and keyboard submission. |
| Analytics → server/src/services/ledger.js and controllers/analyticsController.js | Filtering a 20-row context omitted later pages. Average daily cost used the row count. | Database aggregates include all matching entries. The API fixture verified two pages, full-month totals, heatmap and daily average. |
| client/src/components/features/dashboard/DashboardHome.jsx | Lifetime values and current month values were easy to confuse. | Selected month and elapsed days are visible. The chart opens filtered ledger rows. Confirmed a category and its month survive navigation. |
| server/src/services/finance.js | Loose number conversion and inconsistent last-day filters. | Strict transaction parsing, paise calculations, local calendar boundaries and end-exclusive filters. Tested leap years, midnight, decimal addition and invalid values. |
| server/src/controllers/budgetController.js | Display logic capped actual usage at 100%. | Returned 125%, ₹250 over and ₹0 remaining against a ₹1,000 limit. Only the bar is capped. Alerts are derived from current state without repeated notification writes. |
| server/src/controllers/goalController.js | Updating a whole balance could lose a concurrent deposit. | Atomic contribution and history update. Two deposits of ₹70 and ₹80 both applied. A separate goal retained its full remaining requirement. |
| server/src/models and routes/users.js | Custom options conflicted with fixed ledger enums. | Owner validation, normalized duplicate detection and historical labels. Tested a custom category, other-account rejection, archiving and history retrieval. |
| client/src/services/api.js | A retry counter could reset at zero. Parameter-blind throttling could return an older page. | One bounded retry for eligible reads, separate in-flight queries and no blanket write retries. Tests covered persistent 503, 429, canceled reads and switched identities. |
| client/src/utils/offlineQueue.js | The global queue could persist request headers and discard old failures. | Owner-specific, allowlisted create drafts with stable operation IDs, manual recovery and no automatic legacy replay. Chromium reconnected and showed a single saved entry after reload. |
| server/src/services/identity.js | Firebase sync accepted identity fields directly. Biometric routes lacked sufficient verification. | Firebase Admin verifies ID tokens and email. Unsigned identity requests fail. Biometric access remains unavailable. Ordinary registration, sign-in, sign-out and expiration were tested. |
| server/src/services/schedules.js | A recurring flag did not provide a controlled posting workflow. | Explicit preview and activation, anchored dates, pause, resume, stop and an independent command. Tested clamping, pause, duplicate runner execution and dry run. No live jobs enabled. |
| server/src/routes/export.js | Several export implementations used different inputs. | Common ledger filters, PDF font embedding, CSV escaping and bounded output. Downloaded and compared all four formats. |
| server/src/routes/ai.js and routes/receipts.js | Fallback output and provider-generated advice could be confused. Entry drafts needed a consistent review step. | Local calculations and provider suggestions are labelled. Tested a mocked Groq response, missing-provider fallback, invalid receipt rejection, mocked scan review and unsupported voice handling. |
| server/src/config/database.js, services/readiness.js and indexes.js | Startup retries could wait on the same connection promise. | Explicit readiness and retry loop. Compared indexes, created them on a new local database, confirmed zero missing definitions and checked readiness with NODE_ENV set to production. |

## Evidence

Environment used Node 24.24.0, npm 11.21.3, MongoDB 7.0.14 on loopback, Python Playwright and a Chromium 131 headless build. Unit tests use fixed calendar inputs. Browser smoke tests seed the current Kolkata month with fictional data. Synthetic screenshots are in previews.

| Check | Outcome |
| --- | --- |
| Initial npm ci in each package | Both succeeded. The original client built. ESLint had no client configuration. Server lint and both test commands were missing. Local API startup succeeded with a disposable database. |
| Final clean npm ci | Passed in both packages with lockfiles. Package tooling printed deprecation and install-script warnings. |
| npm run lint in client and server | Both passed with zero allowed warnings. |
| npm test in server | 10 passed, 0 failed, 0 skipped. |
| npm test in client | 4 passed, 0 failed, 0 skipped. |
| npm run integration in server | 13 passed, 0 failed, 0 skipped. Each run uses a new randomly named local database. |
| npm run build in client | Passed. Vite reported an outdated Browserslist database warning. |
| bash tests/browser.sh | 31 logged checkpoints passed in a single Chromium workflow. These are workflow checkpoints, not independent unit tests. |
| Index rehearsal | npm run indexes, npm run indexes -- --apply and repeat check on a fresh, isolated production-mode database. All nine models reconciled. GET /api/health returned healthy. |
| Scheduler | Read-only npm run schedule succeeded. Integration tests executed posting in isolation. |
| Release archive | Source allowlist, credential-pattern scan, ZIP integrity check and protected input equality check. |

### Exact reconciliation

- April 2024 had 25 expenses of ₹100 and income of ₹10,000. Pages returned 20 and 5 unique rows. The period API returned ₹2,500 expenses, ₹7,500 net cash flow, 75% savings, ₹83.33 daily average and ₹100 average expense. A separate May entry was excluded. A second account saw no April data before it added its own entries.
- 10,001 one-paise expenses produced ₹100.01 and 10,001 records. A single oversized download returned a validation error. No silent truncation occurred. MongoDB explain showed an index scan on the owner-scoped ledger query.
- The browser fixture exported ₹75,010.01 income and ₹29,005.00 expenses, giving ₹46,005.01 net. Parsed CSV, JSON and XLSX totals matched. PDF text extraction retained the rupee sign and both totals.
- Layout checks covered 360, 390, 768, 1024 and 1440 CSS pixels on overview, expenses, income, analytics, budgets, goals, recurring, receipt, settings, achievements, AI, heatmap, sign-in and registration. The check compared document and viewport widths. Desktop, mobile and dark overview screenshots were also visually reviewed.
- Browser checks exercised saved search, expense and income CRUD, profile persistence, an unsupported microphone path, receipt preview with a mocked response, contributions, plan preview, chart links, twelve-month trends, account switching, session expiry and failed saves. A separate service-worker-enabled context verified install, offline shell reload, update notification and activation using a temporary test build.
- Expected console messages came from Playwright blocking service workers in the primary context and deliberately injected 400 and 401 responses. The dedicated PWA context enabled the worker. No uncaught page exception was reported by the main checks.

### Performance observations

| Local measurement | Supplied project | Updated project |
| --- | --- | --- |
| Dashboard API requests during first observation window | 5 | 4 |
| PWA precache from standard production builds | 71 entries, 1,899.50 KiB | 36 entries, 1,821.87 KiB |
| Time until the seeded income amount appeared in one local run | 0.543 s | 0.421 s |

The timing is a single local observation, not a performance guarantee. The initial browser comparison used test mode for the old bundle, while the final browser run used the production build. Precache figures use separate production builds of both versions. The client keeps the chart and spreadsheet packages in separate chunks. PWA precaching can still download those chunks during installation.

## Boundaries and checks before public release

- Existing API keys were preserved and excluded from all builds. Real Firebase sign-in, live Groq results, physical microphone and camera permissions, and real OCR model download and recognition require staging checks. A simulated successful scan proves the review workflow, not OCR accuracy.
- Confirm active deployment origins and the configured Firebase project. Verified tokens replace raw identity payloads. Keep biometric access disabled until a complete server-verifiable WebAuthn ceremony is available. Remote device revocation is unavailable.
- Reporting assumes a single INR ledger using Asia/Kolkata because the supplied user schema has no timezone setting. No automatic currency conversion, bank reconciliation or migration of historical balances was performed. Historical custom category labels remain readable.
- The recurring runner is an explicit command. Schedule it separately after review. Operational tests should include multiple worker replicas, recovery after a crash between posting and schedule advancement, and backlog monitoring. Offline replay keys live on ledger records. Reconcile ambiguous pending operations before deleting their originals.
- Browser sessions and pending drafts use local browser storage. A machine shared between people should use separate browser profiles. Review token storage, provider data processing, retention, dependency advisories, OCR resource ceilings and multi-instance rate limiting before public rollout.
- CI configuration is included. No hosted CI run, external deployment, real-user migration, full load test, independent security review, screen-reader audit or physical iOS and Android test was performed. The release is not certified for production use.
