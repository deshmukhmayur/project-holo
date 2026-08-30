# Design API routes

Type: grilling
Status: resolved
Blocked by: 02, 03

## Question

Design the REST API surface for Holo v1. Specify routes, request/response shapes, and error conventions. Astro API routes (filesystem router) or a standalone Bun server?

Routes to design:

### Expenses
- `GET /api/expenses` — list expenses, with query params: `?month=YYYY-MM`, `?category=`, `?paid_by=`
- `POST /api/expenses` — create expense
- `PUT /api/expenses/:id` — update expense
- `DELETE /api/expenses/:id` — delete expense
- `GET /api/expenses/export.csv` — CSV export

### Loans
- `GET /api/loans` — list loans
- `POST /api/loans` — create loan
- `GET /api/loans/:id` — get loan detail + amortization schedule
- `PUT /api/loans/:id` — update loan
- `DELETE /api/loans/:id` — delete loan
- `POST /api/loans/:id/prepayments` — add prepayment
- `DELETE /api/loans/:id/prepayments/:pid` — remove prepayment
- `GET /api/loans/export.csv` — CSV export

### Investments
- `GET /api/investments` — list investments
- `POST /api/investments` — create investment
- `PUT /api/investments/:id` — update investment
- `DELETE /api/investments/:id` — delete investment

### Simulation
- `POST /api/simulate/prepayment` — simulate prepayment impact on a loan (takes loan_id + prepayment scenario, returns revised schedule)
- `POST /api/simulate/sip` — simulate SIP projection (takes investment_id or manual params, returns projected values)
- `POST /api/simulate/net-worth` — run full net worth projection over N months

### Exchange rates
- `GET /api/exchange-rates` — list configured rates
- `POST /api/exchange-rates` — set a rate
- `POST /api/exchange-rates/fetch` — fetch live rates (if API configured)

### Meta
- `GET /api/net-worth` — current net worth snapshot (sum of investments minus sum of outstanding loan principals)

Questions to resolve:

- **Request bodies**: JSON everywhere? Form-encoded for simplicity?
- **Error shape**: `{ error: string, details?: any }` or something richer?
- **Validation**: zod schemas shared between client and server?
- **IDs**: auto-increment integers or UUIDs? UUIDs are better if you ever export/import data between instances.
- **Date format**: ISO 8601 strings (`2026-08-30`) everywhere?
- **Monetary amounts**: sent as integers (paise) or decimal strings to avoid floating-point loss in JSON?
- **CSV export**: server-rendered or generated in the browser from already-fetched data?

Deliverable: a route map with request/response TypeScript types for every endpoint.

## Answer

All resolved via grilling. Astro filesystem API routes (`src/pages/api/*`) — one deployable with the pages; `POST /api/simulate/*` are thin `db → params → engine` wrappers per ticket 03.

### Decisions

1. **Runtime**: Astro API routes, not a standalone Bun server. (Q1)
2. **IDs**: integer auto-increment PKs on every table (incl. `prepayments` as `:pid`). Considered UUID/nanoid; integers win on storage/index size, rowid-free PK, join cost, zero id-generation policy, and debuggable FKs. UUID benefits (opacity, sync, sharding) don't apply: no auth, Tailscale-gated, single instance, single SQLite file. Re-keying on a hypothetical v2 import is a migration script, not an architecture change — not hard to reverse. (Q2, Q9)
3. **Money over the wire**: JSON integers in minor units (paise/cents), mirroring the schema exactly. Display formatting lives once in the UI money util. (Q3)
4. **Bodies & validation**: JSON everywhere; hand-written zod schemas in one shared module imported by API routes (parse → 400) and Preact islands (inline errors). Not `drizzle-zod` — API bodies aren't table rows. (Q4)
5. **Errors**: status codes carry semantics; body `{ error: string, details?: unknown }`. 400 validation (details = zod issues as `{ path, message }[]`), 404 missing id, 405 wrong method, 500 catch-all. Success returns the resource/series directly — no envelope, no error at 200. (Q5)
6. **Dates**: ISO `yyyy-mm-dd` text end to end, matching schema storage. (assumption confirmed)
7. **List semantics**: no auth, no pagination (Tailscale-gated, household scale); filters (`?month=`, `?category=`, `?paid_by=`) shared between JSON list and CSV export; last-write-wins concurrency. (assumptions confirmed)
8. **CSV export**: server-side `GET .../export.csv` honoring the same shared filter params. (Q6)
9. **Exchange rates**: one resource, one route — `POST /api/exchange-rates` on the singleton row: body with `rate` sets a manual rate; empty body fetches from Frankfurter with last-known-rate fallback. `GET /api/exchange-rates` returns current rate + source + updated_at. `POST /api/exchange-rates/fetch` dropped. (Q7)
10. **Net worth snapshot**: `GET /api/net-worth` returns `{ netWorthMinor, assetsMinor, liabilitiesMinor, investmentsByType, loansByLender }` — INR minor units, USD converted once at the current stored rate, computed live, never stored. (Q8)

### Route map

Same routes as the question body, amended:

- Exchange rates: `GET /api/exchange-rates`, `POST /api/exchange-rates` (manual set or Frankfurter fetch, per decision 9)
- Types live in `src/lib/api/` alongside the zod schemas; request/response types exported for island use.
- Simulation route bodies mirror engine signatures (minor units, bps); responses are the engine's return shapes verbatim.