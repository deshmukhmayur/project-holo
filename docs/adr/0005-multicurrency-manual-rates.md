# Multi-currency storage with manually refreshed exchange rates

Status: accepted

Amounts keep the currency they were made in (Currency is a property of each amount, per the glossary), and INR↔USD conversion happens via exchange rates we control: a single-row `exchange_rates` table, updated manually or via a one-button Frankfurter fetch, with the rate captured per expense at entry time and the current rate used only for USD investment valuation. The alternative — normalizing everything to INR at write time — would make queries trivially uniform but would discard the true foreign-currency amount (a USD expense really was N USD at point of sale) and bake a possibly-stale rate into immutable historical rows. We chose data fidelity at entry over query simplicity, accepting that cross-currency aggregation and valuation must go through the rate table explicitly.

## Considered Options

- **Normalize to INR on write**: simplest reads, but loses original amounts and freezes volatile FX rates into history.
- **Full historical FX rate table** (daily rates): maximal fidelity, overkill for a household tool where a handful of USD transactions matter.

## Consequences

- Every aggregate spanning currencies must convert explicitly; there is no "everything is INR" shortcut.
- Stale rates are a known, accepted failure mode: the UI shows last-known-rate age rather than auto-refreshing.
- If a different rate model is ever wanted, historical rows keep their captured rates and only valuation logic changes.
