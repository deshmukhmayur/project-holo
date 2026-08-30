# Design the Drizzle schema

Type: prototype
Status: resolved
Blocked by: 01

## Question

Design the full Drizzle ORM schema (TypeScript, `bun:sqlite` driver) for Holo v1. Produce a schema file with all tables, columns, types, indexes, and relations.

Entities to model:

- **Expense**: amount, currency, category (enum from fixed vocabulary), paid_by (string), date, description/notes, created_at. Per the glossary (ticket 01): a USD expense captures the exchange rate at entry time (rate used + INR equivalent, or equivalent stored — schema's choice).
- **Loan**: principal, annual_interest_rate, tenure_months, start_date, currency, name/label, paid_by
  - **Prepayment**: loan_id, amount, date — ordered list of extra payments on a loan
- **Investment**: principal (current corpus value), sip_amount (monthly), sip_day_of_month (1–28), expected_return_rate (annual %), type (enum: stock, mutual_fund, etf, fixed_deposit, ppf, epf, cash, rsu, espp, other), notes (freeform for "other"), currency, paid_by, start_date, grant_price (optional, for RSU/ESPP), shares (optional, for stock-based holdings)
- **ExchangeRate**: from_currency, to_currency, rate, updated_at — user-configured or fetched rates. Per ticket 07: single row (current USD↔INR), seeded. USD Investments are valued at this current rate; Expenses do NOT read it (they capture at entry).

Edge cases and constraints:

- SIP day of month must be 1–28 (not 29–31, avoids month-end edge cases)
- Loan tenure in months, but display as years+months
- Interest rates stored as percentages (e.g., 8.5 for 8.5%), not decimals
- Amounts as integers (paise/cents) or decimals? Pick one and justify
- What happens to deleted records? Soft-delete or hard-delete?
- Should there be an `updated_at` on every table?
- Category vocabulary: where does it live? Enum in Drizzle schema or a separate lookup table?

Deliverable: a `src/db/schema.ts` file (notional path) with the complete Drizzle schema as TypeScript code.
## Answer

Draft schema at `src/db/schema.prototype.ts` (prototype branch of the file; validated decisions below fold into the real `src/db/schema.ts` during implementation).

Decisions:

- **Amounts**: integer minor units (`*_minor` columns) — paise/cents. SQLite REAL is binary floating point and drifts on money; ints are exact. Display formatting happens in the app layer.
- **Rates**: integer basis points. Interest/return 8.5% → 850; FX 84.50 INR/USD → 845000. All bps↔display conversion lives in one shared money util so scaling is handled in exactly one place (per user: "as long as the FX and basis points are handled cleanly").
- **Shares**: REAL — fractional units (ESPP/RSU). Unit count, not money, so float is acceptable.
- **Category**: text column + TS-side const enum, no lookup table (fixed vocabulary).
- **Deletes**: hard delete. No audit need.
- **`updated_at`**: on every table, sqlite `unixepoch()` default.
- **Contributors**: freeform `paid_by` text, no table/FK, per glossary.
- **USD expenses**: store `captured_rate` (bps) + `amount_inr_minor` at entry; CHECK enforces presence when currency = USD.
- **`exchange_rates`**: single-row table (id fixed = 1), `rate_bps` + `source` (`manual` | `frankfurter`), seeded.
- **CHECK constraints**: SIP day 1–28; sip amount ⟺ sip day both null or both present; non-negative rates; positive amounts.
- Dates as ISO `yyyy-mm-dd` text; timestamps as unixepoch ints.
