# 15: Net Worth projection

**What to build:** A household member can run a Net Worth projection over a horizon they choose (free months, with 5y/10y/20y presets) and see the projected series as a chart, defaulting to Real Values with a toggle to Nominal. The engine's SIP future-value, whole-series projection (loans and investments independently, no budget coupling; USD converted once at month 0; cash counted at 0% or its account rate), and deflation functions land here and are tested against the full ticket-03 scenario list. Inflation is a per-run parameter (default 8%), never persisted. Prepayments can be simulated inside the projection to compare pay-off-early vs invest.

**Blocked by:** 14.

**Status:** resolved

- [x] Projection page with horizon input and 5y/10y/20y presets
- [x] uPlot chart of the projected series, defaulting to Real Values, toggleable to Nominal
- [x] Inflation slider/input per run (default 8%), not persisted
- [x] Simulated prepayments alter the projected loan trajectory
- [x] Engine functions usable in browser islands and via `/api/simulate/*` wrappers mirroring engine signatures
- [x] Engine tests cover all 11 ticket-03 scenarios (SIP alignment, USD conversion, deflation, cash behavior, long horizons)
