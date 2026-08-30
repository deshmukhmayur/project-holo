# Holo v1

Type: spec
Status: ready-for-agent
Blocked by: —

## Problem Statement

A two-person household dealing in INR and USD has no single place to see what they own, what they owe, and where they're headed. Expenses get scattered across payment apps; loan balances are opaque (the bank's numbers, not derived ones); investment values live in half a dozen portals; and none of it answers "what's our net worth today, and what will it look like in 10 years if things keep going as they are?" Existing personal-finance apps are built for one person, one currency (INR-only or USD-only), and demand bank credentials — none fit a private, self-hosted, two-person, dual-currency household.

## Solution

Holo: a self-hosted household finance companion. Track Expenses as they happen (with the Exchange Rate captured at entry time for USD spends), model formal Loans with derived amortization (EMI, prepayments reducing tenure), track Investments including SIPs, and see a Net Worth snapshot today plus a projected series under configurable assumptions (expected returns, inflation, prepayments). Runs as a PWA from a Raspberry Pi at home, reachable only over Tailscale — no accounts, no auth, just two Contributors identified by a freeform label.

## User Stories

1. As a household member, I want to record an Expense with amount, category, date, Currency, and Contributor, so that spending is captured at the moment it happens.
2. As a household member, when I record a USD Expense, I want the Exchange Rate captured automatically at entry time, so that I can later read the Expense in INR without guessing the rate that day.
3. As a household member, I want the captured Exchange Rate editable per-Expense, so that I can correct a bad rate capture.
4. As a household member, I want to browse and filter past Expenses by date range, category, and Contributor, so that I can answer "where did the money go last month?"
5. As a household member, I want to export the filtered Expense list as CSV, so that I can do my own analysis outside Holo.
6. As a household member, I want to delete an Expense, so that mistakes don't pollute the record.
7. As a household member, I want to add a Loan with principal, annual interest rate, and tenure in months, so that Holo can derive the EMI and full amortization schedule for me.
8. As a household member, I want to see the amortization schedule month-by-month (EMI split into interest and principal components, outstanding principal), so that I understand exactly where the loan stands rather than trusting a bank's number.
9. As a household member, I want to record a Prepayment against a Loan, so that I can see the revised schedule: reduced tenure and total interest saved.
10. As a household member, I want a prepayment larger than the outstanding principal to simply pay the loan off, so that the schedule never shows impossible negative balances.
11. As a household member, I want to mark a Loan as fully paid and have it leave active views, so that finished loans don't clutter the dashboard.
12. As a household member, I want to add an Investment with its current value, Currency, expected return, and category (stocks, mutual funds, FD, PPF, EPF, cash…), so that everything value-holding lives in one place.
13. As a household member, I want to attach a SIP (monthly amount + day of month) to an Investment, so that ongoing contributions are modeled in projections.
14. As a household member, I want SIP days capped at 1–28, so that a SIP never falls off the calendar in short months.
15. As a household member, I want to update an Investment's value whenever I check the portal, so that the Net Worth snapshot reflects reality.
16. As a household member, I want to add or edit Contributors as freeform labels, so that my wife and I can attribute Expenses and ownership without accounts.
17. As a household member, I want a Net Worth page as the home screen showing Assets (Investments) minus Liabilities (outstanding Loan principals) with a breakdown panel, so that the single number I care about is the first thing I see.
18. As a household member, I want USD Investments valued at the current stored Exchange Rate, so that everything on the dashboard reads in one currency.
19. As a household member, I want a manual "fetch exchange rates" button, so that I control when the rate updates and it never silently fails.
20. As a household member, when the rate fetch fails, I want the last known rate used with a visible staleness indicator, so that projections keep working and I know how fresh the rate is.
21. As a household member, I want to run a projection over a horizon I choose (with 5y/10y/20y presets), so that I can see where Net Worth lands on the timescales I actually think about.
22. As a household member, I want projected charts defaulting to Real Values with a toggle to Nominal, so that a 20-year projection doesn't flatter me with inflation-inflated numbers.
23. As a household member, I want to adjust the inflation assumption (default 8%) per simulation run, so that I can stress-test against different futures without changing stored data.
24. As a household member, I want to simulate prepayments inside the projection, so that I can compare "pay off the loan early" against "invest the surplus" before committing real money.
25. As a household member, I want loans and investments projected independently with no budget coupling, so that the model stays honest and simple — the EMI is not "spent" out of investments in the simulation.
26. As a household member, I want cash to stay counted in projections (growing at 0% or its account rate), so that my emergency fund doesn't vanish from future views.
27. As a household member, I want the app installable as a PWA on my phone, so that recording an Expense feels like a native app.
28. As the operator of the household server, I want to deploy Holo with a single container and a data volume, so that upgrades are pull-and-restart and the SQLite database survives rebuilds.
29. As the operator, I want a health endpoint, so that the container healthcheck and my monitoring know the app is alive.
30. As the operator, I want documented backup via `VACUUM INTO`, so that losing the Pi doesn't mean losing the ledger.
31. As the operator, I want the app reachable only via Tailscale with no auth, so that the app stays simple while remaining private to our devices.

## Implementation Decisions

- **Stack** (ADR 0001–0003): Astro + Preact islands, Bun toolchain, SQLite via Drizzle (`bun:sqlite`), Tailwind CSS, uPlot for charts. Standalone `@astrojs/node` output, port 4321.
- **No auth** (ADR 0006): served over Tailscale only. Auth is a future topic, not a won't-do.
- **Money representation** (ADR 0004): all money as integer minor units (paise/cents), all rates as basis points; one shared money util for scaling. Fractional REAL for Investment shares. Basis points everywhere avoids float money everywhere.
- **Multi-currency** (ADR 0005): Currency is a property of every amount. Single-row `exchange_rates` table with source and timestamp; Frankfurter (`api.frankfurter.dev`) as the fetch source — no API key, self-hostable — with last-known-rate fallback. Rate captured per USD Expense at entry (CHECK constraint enforces capture).
- **Domain rules** (CONTEXT.md): Expense vs Investment by the value-tracking rule; no umbrella term over both; only formal amortizable loans; Asset/Liability exist only as aggregation labels in the Net Worth definition; Net Worth is snapshot + projection, never stored history; SIP is a property of an Investment.
- **Schema** (ticket 02, draft at `src/db/schema.prototype.ts`): integer auto-increment PKs (UUID/nanoid rejected — single instance, no auth); TS enum categories; hard deletes; CHECK constraints for SIP day 1–28 and USD-rate capture.
- **Simulation engine** (ticket 03): pure module, no DB or side effects; importable in browser islands and wrappable by API routes. Everything compounds monthly; amortization rounds per-row with a balloon final payment; projections carry full precision and round at display only; prepayments always reduce tenure (clamped at payoff); SIP contributions aligned calendar-free from month 1 (day-of-month does not affect projection math); USD converted once at month 0; whole series (assets − liabilities) deflated for Real Values; cash grows at 0% or its `expected_return_bps`. Horizon = user-entered months with 5y/10y/20y presets. Inflation default 8%, never persisted.
- **API** (ticket 04): Astro filesystem routes under one deployable; money as minor-unit integers over the wire; ISO dates; shared hand-written zod schemas in the API lib; errors `{ error, details? }` with real status codes, no envelope; `POST /api/exchange-rates` doubles as manual-set and Frankfurter-fetch (with last-known fallback); `GET /api/net-worth` returns the full dashboard snapshot; simulation routes mirror engine signatures; no auth, no pagination; server-side CSV with shared filters.
- **UI** (ticket 05): sidebar on desktop / bottom tabs on mobile; `/net-worth` is the home page; add-Expense is a modal; Loans and Investments get dedicated pages; empty states sketched per page.
- **Deployment** (ticket 08): `Containerfile` (Bun build → slim arm64 runtime), `compose.yaml` with volume `holo-data` at `/data` and healthcheck on `/api/health`; README covers backup (`VACUUM INTO`), `tailscale serve --bg 4321`, PWA install.

## Testing Decisions

- **What makes a good test**: assert external behavior only — JSON over the HTTP wire, returned series from the engine — never internal call graphs or private state. A test that survives a refactor of the engine's internals while the output series stays identical is a good test.
- **Seam 1 — HTTP API**: route handlers tested against an in-memory SQLite database through the real route code with the real zod schemas: create/read/update/delete round-trips, error shapes and status codes, CSV output, net-worth snapshot math, exchange-rate fetch/fallback behavior.
- **Seam 2 — Simulation engine**: pure functions tested directly against the 11 scenarios already specified in ticket 03 (EMI math, amortization with balloon final payment, prepayment clamping, SIP alignment, USD conversion, deflation, cash behavior, long horizons).
- **Browser islands**: not unit-tested. One manual smoke pass through the UI (add an Expense, watch Net Worth move) covers the thin island layer over the API.
- **Prior art**: none in-repo yet (greenfield) — the engine test scenarios in ticket 03 are the closest thing to a test spec and seed the engine suite directly.

## Out of Scope

- Goal tracking (buy house, vacation)
- Vesting schedule modeling (RSUs, ESPP as instruments to *track* are fine; their vesting is not)
- Income tracking
- Live stock price fetching
- Offline support
- Budget-vs-actual tracking
- Fiscal-year (Apr–Mar) views
- Floating-rate loans
- Receipt / OCR uploads
- Historical Net Worth tracking (no stored snapshots; loan principals are reconstructible from amortization math, investment values are not)
- Depreciating-asset concept (e.g., laptop as a tracked asset)
- Informal debt (family, friends)
- Authentication

## Further Notes

- All design decisions were resolved through per-topic tickets (01–08 in this directory); this spec synthesizes them and is the single entry point for implementation.
- The schema prototype at `src/db/schema.prototype.ts` and the engine design in ticket 03 (signatures, edge cases, 11 test scenarios) are the most decision-dense artifacts — consult them directly during implementation.
- Six ADRs in `docs/adr/` record the tech choices; uPlot and Podman were screened out as easily reversible and are recorded in ADR 0001.
- Repo is greenfield: no commits yet, only the schema prototype exists in `src/`.
