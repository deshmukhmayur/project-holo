# Holo v1 &mdash; Destination

A spec with ADRs covering the domain model, Drizzle schema, simulation engine design, API routes, page mockups, and tech choices for Holo v1 &mdash; a household finance companion.

## Notes

- **Domain**: personal finance for a two-person household (me + wife), INR &amp; USD
- **Stack**: TypeScript, Bun, Astro + Preact islands, Tailwind CSS, Drizzle + `bun:sqlite`, uPlot
- **Platform**: PWA served from Podman on a Raspberry Pi, accessed via Tailscale
- **Skills to consult**: domain-modeling, grilling, prototype, research
- **Tracker**: local markdown files under `.scratch/holo-v1/`

## Decisions so far

- [Research exchange rate APIs](issues/07-research-exchange-rate-apis.md): Frankfurter (`api.frankfurter.dev`) — no API key, no quota, any base currency, self-hostable. Manual fetch button via `POST /api/fetch-rates` with last-known-rate fallback.
- [Define the domain glossary](issues/01-define-domain-glossary.md): Written to [CONTEXT.md](../../../CONTEXT.md). Expense vs Investment by the value-tracking rule; no umbrella term; formal loans only; Asset/Liability as aggregation labels; Net Worth is snapshot + projection, no history; SIP is a property of an Investment; Currency is per-amount; Exchange Rate captured per Expense at entry, current rate for USD Investment valuation; inflation default 8%.
- [Design the Drizzle schema](issues/02-design-drizzle-schema.md): Draft at `src/db/schema.prototype.ts`. Integer minor units (paise/cents) for all money, basis points for all rates (one shared money util for scaling); fractional REAL shares; TS enum categories; hard delete; single-row exchange_rates with source; CHECK constraints for SIP day 1–28 and USD-rate capture.
- [Design the simulation engine](issues/03-design-simulation-engine.md): Pure module in `src/lib/simulation/`. Everything compounds monthly; amortization rounds per-row (balloon final payment), projections round at display only; prepayments always reduce tenure (clamped at payoff); SIP contributions aligned calendar-free from month 1; net worth projects loans and investments independently with no budget coupling; USD converted once at month 0; whole series (assets − liabilities) deflated for real values; cash grows at 0% (or its account rate via `expected_return_bps`) and stays counted. Horizon = user-entered months with 5y/10y/20y presets. Engine runs in browser islands AND as `/api/simulate/*` wrappers (ticket 04 routes stay). Signatures, edge cases, and 11 test scenarios in the ticket.
- [Design API routes](issues/04-design-api-routes.md): Astro filesystem API routes (`src/pages/api/*`), one deployable. Integer auto-increment PKs everywhere (UUID/nanoid considered and rejected — benefits don't apply to a single-instance, no-auth app). Money as minor-unit integers over the wire; ISO dates; JSON bodies with shared hand-written zod schemas (`src/lib/api/`); errors `{ error, details? }` with real status codes, no envelope; server-side CSV with shared filters; `POST /api/exchange-rates` doubles as manual-set and Frankfurter-fetch (with last-known fallback); `GET /api/net-worth` returns full dashboard snapshot. No auth, no pagination; simulation routes mirror engine signatures.

- [Write tech stack ADRs](issues/06-write-tech-stack-adrs.md): Six ADRs in `docs/adr/` — Astro+Preact islands, Bun toolchain, SQLite, integer money, multi-currency manual rates, no-auth via Tailscale (auth is a future topic, not won't-do). uPlot and Podman screened out as easily reversible.
- [Sketch page mockups](issues/05-sketch-page-mockups.md): Sidebar on desktop / bottom tabs on mobile; `/net-worth` is the home page; add-expense is a modal, loans/investments get dedicated pages; per-page layouts + empty states sketched in ASCII in the ticket.
- [Spec deployment](issues/08-spec-deployment.md): `Containerfile` (Bun build → slim runtime, arm64), `compose.yaml` (volume `holo-data` at `/data`, healthcheck on `/api/health`), README deployment section (backup via `VACUUM INTO`, `tailscale serve --bg 4321`, PWA install). Port 4321; standalone `@astrojs/node` output under Bun's Node-compat.

## Spec

- [Holo v1 spec](spec.md): Synthesizes tickets 01–08 into a single implementable spec (`ready-for-agent`).

## Implementation tickets

All `ready-for-agent`, in dependency order:

- [09 Scaffold and deployable skeleton](issues/09-scaffold-deployable-skeleton.md) — resolved
- [10 Expenses, Contributors, and Exchange Rates](issues/10-expenses-contributors-exchange-rates.md) — blocked by 09
- [11 Loans and amortization](issues/11-loans-amortization.md) — blocked by 09
- [12 Prepayments](issues/12-prepayments.md) — blocked by 11
- [13 Investments and SIPs](issues/13-investments-sips.md) — blocked by 09
- [14 Net Worth home page](issues/14-net-worth-home-page.md) — blocked by 10, 11, 13
- [15 Net Worth projection](issues/15-net-worth-projection.md) — blocked by 14
- [16 CSV export, PWA, deployment docs](issues/16-csv-pwa-deployment-docs.md) — blocked by 10

Frontier: 10, 11, 13 (unblocked once 09 is done).

## Not yet specified

(nothing &mdash; all specifiable work is ticketed)

## Out of scope

- Goal tracking (buy house, vacation)
- Vesting schedule modeling (RSUs, ESPP)
- Income tracking
- Live stock price fetching
- Offline support
- Budget-vs-actual tracking
- Fiscal-year (Apr&ndash;Mar) views
- Floating-rate loans
- Receipt / OCR uploads
- Historical net worth tracking — loan principals are reconstructible from amortization math, but investment values are not (no historical valuations stored); would require periodic snapshots
- Depreciating asset concept (e.g., laptop as tracked asset)