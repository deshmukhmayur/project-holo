# Monetary amounts as integers (paise/cents)

Status: accepted

All money is stored and computed as integers in minor units — paise for INR, cents for USD — and all rates (interest, expected returns) as integer basis points, with one shared money util for scaling. This avoids floating-point accumulation errors in financial math: `0.1 + 0.2 !== 0.3` in IEEE 754, and a ledger that silently loses or gains paise over thousands of rows is unacceptable for a finance tool. The cost is that every UI surface must format minor units for display, every API payload is minor-unit integers over the wire, and divisions (amortization, projections) need explicit rounding rules (already specified: per-row rounding for amortization, display-time rounding for projections).

## Considered Options

- **Floating point** (plain JS numbers in rupees): simplest to write, silently wrong to accumulate.
- **Decimal library** (e.g., decimal.js): correct, but a runtime dependency on every money path and a non-serializable type over the wire and into SQLite.

## Consequences

- Do not "simplify" a money field back to a float; the integer representation is deliberate.
- Rounding rules are per-operation decisions recorded in the simulation design, not incidental.
