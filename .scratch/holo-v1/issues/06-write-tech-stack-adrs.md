# Write tech stack ADRs

Type: grilling
Status: resolved

## Question

Write Architecture Decision Records for the key technology choices. Each ADR must satisfy all three criteria: hard to reverse, surprising without context, and the result of a real trade-off.

Candidates for ADRs:

1. **Astro + Preact islands over Next.js or SPA** — why a multi-page app with islands of interactivity rather than a full SPA? Key trade-offs: bundle size, navigation model, PWA support, Astro's server-rendering model vs. client-side fetching.

2. **SQLite over Postgres/MySQL** — why a single-file embedded database for a household finance tool? Key trade-offs: zero-ops vs. concurrent access, file size limits, backup story, Drizzle compatibility.

3. **uPlot over Recharts/Chart.js** — why a canvas-based, framework-agnostic charting library? Key trade-offs: bundle size, customization API, Preact compatibility, chart types supported.

4. **Podman over Docker on Raspberry Pi** — daemonless, rootless, or just preference? Key trade-offs: compose compatibility, image availability for ARM, Tailscale integration.

5. **Multi-currency with manual exchange rates** — why not normalize everything to INR? Key trade-offs: data fidelity vs. query simplicity, exchange rate volatility, reporting consistency.

6. **Monetary amounts as integers (paise/cents)** — decided in ticket 02, but the ADR captures the _why_: avoiding floating-point arithmetic errors in financial math. Cite the 0.1 + 0.2 problem.

Questions:

- Are any of these not "surprising without context"? If the choice is obvious given the constraints (household tool, Pi, solo dev), skip the ADR.
- ADRs go in `docs/adr/` with sequential numbering. Start at 0001.

Deliverable: one `.md` file per ADR in `docs/adr/`.

## Resolution

Six ADRs written in `docs/adr/`, using the full template (Status, Considered Options, Consequences):

1. [0001-astro-preact-islands.md](../../../docs/adr/0001-astro-preact-islands.md) — islands over SPA; islands fetch independently, no shared client state.
2. [0002-bun-runtime.md](../../../docs/adr/0002-bun-runtime.md) — Bun as the whole toolchain; `bun:sqlite` makes it load-bearing.
3. [0003-sqlite-over-postgres.md](../../../docs/adr/0003-sqlite-over-postgres.md) — zero-ops for single-writer household scale; backup = copy one file.
4. [0004-integer-money.md](../../../docs/adr/0004-integer-money.md) — paise/cents integers + basis points; do not "fix" back to floats.
5. [0005-multicurrency-manual-rates.md](../../../docs/adr/0005-multicurrency-manual-rates.md) — fidelity at entry over query simplicity; stale rates accepted, UI shows rate age.
6. [0006-no-auth-tailscale.md](../../../docs/adr/0006-no-auth-tailscale.md) — Tailscale is the auth boundary; **auth is a future topic, not a permanent won't-do** — any exposure beyond the tailnet supersedes this ADR.

Screened out by the three-criteria test (both fail "hard to reverse"): uPlot (afternoon swap) and Podman (near-identical compose files). Two additions beyond the original candidates passed and were written: Bun (Q2) and no-auth/Tailscale (Q3).
