# API and data contracts

Prefix all paths below with /api. Supply an application JWT as a Bearer token for private requests. The server derives ownership from the token. It ignores client-supplied owner fields. Most validation errors use HTTP 400, authentication errors 401, missing records 404 and stale or conflicting mutations 409. Retain X-Request-ID when reporting failures. Never attach authorization headers or financial data to error reports.

## Access and profile

| Method and route | Input or behavior |
| --- | --- |
| POST /auth/register | email, fullName and password. Minimum eight characters, mixed case, digit and supported symbol. |
| POST /auth/login | email and password. Successful responses include data.token and data.user. |
| GET /auth/me | Current verified application identity. |
| POST /auth/firebase-sync | Requires idToken. The server derives the identity and verified email from Firebase Admin. Raw UID payloads are rejected. |
| POST /auth/link-firebase | Signed-in user plus verified idToken with matching email. |
| PUT /users/profile | fullName and email. Provider-managed emails cannot be changed here. |
| PUT /users/change-password | currentPassword and newPassword. Sign in again after success. |
| GET or PUT /users/categories | expense and income arrays of value and label objects. Submit either or both. Archiving removes options from future entries. Stop linked schedules first. |
| GET /users/profile/stats, GET or PATCH /users/preferences | Profile counts and legacy color preference. The new theme switch is device-local. |
| GET /users/sessions | Current-device metadata only. Remote deletion returns a conflict. |

## Ledger

GET /expenses and GET /income return data and pagination. Use page starting at 1 and limit from 1 to 100, default 20. Sort choices are newest, oldest, highest and lowest. Supported parameters include q, category or source, paymentMode for expenses, minAmount, maxAmount, tags, startDate and endDate. A month value such as 2024-04 selects a calendar month. It takes precedence over individual dates.

POST to the same collections with date, amount, category or source and optional description. An expense can also have paymentMode and tags. Use an Idempotency-Key of 8–100 letters, digits, hyphens or underscores. The due_ prefix is reserved. Repeat the identical key and payload on uncertain delivery. A different payload with a previously accepted key conflicts. Keys are unique within each user's collection and live on the created record. Deleting a record also deletes its key. Do not replay a removed operation.

PUT /expenses/:id and /income/:id accept editable fields. Include updatedAt from the last read to reject stale edits. DELETE with the same paths removes one entry. POST /expenses/bulk-remove and /income/bulk-remove require ids and confirm set to true and affect at most 100 owner records. Legacy DELETE /expenses requires explicit confirmation in the request body. The current UI uses selected items.

GET /expenses/summary and /income/summary return matching totals, grouped totals and a separate current-month field. Category and source lookups remain under /expenses/categories and /income/sources. GET /expenses/recent/:limit is capped at 100. POST /expenses/search accepts query and returns a plain-English search summary with up to 500 recent matches. Legacy /expenses/filter and /filters/quick/:preset are capped at 500 displayed entries. Saved views use GET or POST /filters, PUT or DELETE /filters/:id and POST /filters/search.

## Financial rules and analytics

- Currency is INR. The accepted transaction range is ₹0.01 through ₹1,00,00,000.00. Send a decimal string or number. Amounts remain rupees in the database. Ledger totals are calculated with integer paise and returned in rupees.
- Dates are YYYY-MM-DD in Asia/Kolkata. Existing date-only UTC midnight records retain the same Indian date. Query windows include the start and exclude the next day after the end. Future planned items do not enter totals. This version uses a single reporting timezone.
- GET /analytics/period?month=2024-04 provides income, expenses, net, savingsRate, expenseCount, incomeCount, avgDaily, avgTransaction, daily series, categories, sources, recent activity and previous month. Omit month for the current period. Net equals income less expenses. A missing savings denominator returns null. Current-month daily average includes elapsed days with no spending. Prior periods include all calendar days.
- GET /analytics/trend?month=2024-04&months=6 accepts 3, 6 or 12 months including the selected month. GET /analytics/heatmap accepts year and a one-based month. Legacy /analytics/dashboard retains lifetime fields and separate current-month values. Use /analytics/period for month-specific categories and savings rate.
- GET /analytics/score, /analytics/patterns and /analytics/predictions provide heuristic insights. The projections use recent active months and a 5% monthly growth assumption. They are estimates. GET /budget-recommendations uses the three previous full months.

## Planning, assistance and downloads

| Route | Contract |
| --- | --- |
| GET /budgets | Optional month. Amounts include budget, spent, remaining, over and uncapped percentage. Status values are under, warning, at or over. |
| POST /budgets, DELETE /budgets/:category | Upsert category and monthlyBudget or remove a limit by encoded category. One repeating limit per category. |
| GET or POST /goals | List or create by name, targetAmount, optional currentAmount and deadline. |
| PUT or DELETE /goals/:id | Change or remove a goal. GET /goals/stats reports remaining money per goal before adding it up. |
| POST /goals/:id/contributions | Positive amount. Atomically records history and increases the goal. No expense is generated. |
| GET /schedules | Schedules including upcoming dates and status. |
| POST /schedules/preview | kind, frequency, start, optional end and ledger template fields at the top level. Returns the proposed plan and up to three dates. |
| POST /schedules | Same fields plus confirm set to true. Frequencies are weekly, monthly and yearly. |
| PATCH /schedules/:id | Set status to active, paused or stopped. Use the separate runner for posting. |
| POST /voice/parse, POST /receipts/scan | Send transcript or multipart field receipt. Review the draft before using the normal ledger route. Legacy /voice/expense requires explicit confirmation. |
| POST /ai/chat | message, optional conversationId and month. Returns response, conversationId and apiUsed. GET /ai/suggestions returns labelled suggestions. |
| GET /ai/conversations, GET or DELETE /ai/conversations/:id | Active conversation index, details and removal. POST /ai/conversations/new reserves an identifier. |
| GET /achievements | Earned badges and newly awarded milestones. |
| GET /export/all, /export/all-csv, /export/comprehensive-pdf | JSON, CSV and PDF. Use ledger filters plus optional kind of income or expense. The XLSX download is built locally from filtered JSON. Unscoped JSON includes current budget and goal snapshots. |
| GET /export/expenses, /export/income, /reports/pdf | Type-specific CSV and PDF compatibility paths. The CSV columns use one normalized format. Review consumers before rollout. |
| GET /health, /health/ping | Readiness and liveness. The unprefixed /health endpoint is informational. |

Downloads reject windows above 10,000 matching rows. Narrow the date range. Files contain private user data. Save them only in approved locations.
