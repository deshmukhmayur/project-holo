# Design the simulation engine

Type: grilling
Status: resolved
Blocked by: 02

## Question

Design the pure-function simulation engine. Define exact function signatures, algorithms, edge cases, and test scenarios.

Functions to design:

1. **EMI calculation**: given principal, annual interest rate, tenure months → monthly EMI. Formula: `P × r × (1+r)^n / ((1+r)^n − 1)` where r = monthly rate.

2. **Amortization schedule**: given the same inputs → array of `{month, emi, interest_component, principal_component, outstanding_principal}` for each month of the tenure.

3. **Prepayment impact**: given a loan + list of prepayments → revised amortization schedule showing reduced tenure and total interest saved. Two modes: reduce EMI (keep tenure) vs. reduce tenure (keep EMI). Which one does Holo use?

4. **SIP future value**: given principal (current corpus), monthly SIP amount, expected annual return rate, months, and optional annual inflation rate → projected nominal value + real (inflation-adjusted) value. Formula: `P × (1+r)^n + SIP × ((1+r)^n − 1) / r` for nominal; divide by `(1 + inflation_rate/12)^months` for real.

5. **Net worth projection**: given a list of investments (with their SIPs), a list of loans (with their EMIs and prepayments), months, and optional annual inflation rate → project net worth month-by-month, returning both nominal and real series.

6. **Inflation adjustment**: helper that converts a nominal monthly series to real values given an annual inflation rate. `realValue(month) = nominalValue(month) / (1 + annualInflationRate/12)^month`.

Questions to resolve:

- **Interest rate convention**: monthly compounding for loans, annual/quarterly for investments? Or everything monthly for consistency?
- **Rounding**: to nearest paisa/cents at each step, or carry full precision and round only for display?
- **Negative balances**: what if a prepayment exceeds outstanding principal?
- **SIP date alignment**: if today is the 15th and SIP date is the 10th, does the next SIP happen on the 10th of next month? What if SIP day > days in month (e.g., 31 in February)?
- **Performance**: should schedules be generated in the browser (Preact island) or on the server? A 30-year loan = 360 rows — trivially fast either way.
- **Inflation rate**: a simulation-time parameter (no persistence). Default: 8% (long-run Indian CPI average, per ticket 01). The UI provides a slider or input to adjust it per simulation run.
- **Real vs nominal display**: charts default to real (inflation-adjusted) values with a toggle to nominal. This is critical for long-horizon projections (20+ years) where inflation compounds dramatically.
- **Function purity**: all functions should be pure (no DB calls, no side effects). This makes them testable and the simulation engine importable anywhere.

Deliverable: function signatures in TypeScript + test case table (input → expected output) for each function.

## Answer

All decisions resolved via grilling. Full design below; reference implementation + tests land during build.

### Decisions

1. **Compounding**: everything monthly. Annual rates divide by 12 (`monthlyRate = annualRateBps / 120000` as a float). No per-instrument compounding conventions — these are projections with user-supplied expected returns, not accounting.
2. **Rounding**: split by function. Amortization rounds every row to integer minor units (outstanding must land exactly on 0 in the final month). Investment/net-worth projections carry full float precision and round only at display.
3. **Prepayment mode**: reduce tenure, keep EMI — the only mode. Standard Indian home-loan default, saves more interest, halves the UI/test matrix.
4. **Overpayment**: clamp. A prepayment larger than outstanding principal closes the loan that month; later prepayments are ignored (also validated at the API layer).
5. **SIP alignment**: calendar-free monthly steps. The first contribution lands on the next occurrence of `sip_day_of_month` relative to today; projections otherwise use month indices only. No partial-month modeling — off by at most one contribution.
6. **Engine runs in browser islands** for live slider recompute, **and** `/api/simulate/*` routes stay in ticket 04 as thin wrappers over the same pure functions ("could be useful in the future" — user's call). The engine itself is one pure module; the API handlers call `db → params → engine`.
7. **Net worth projection**: no coupling between loans and investments. No income/budget modeling (income is out of scope v1); the two tracks grow independently: loans decline by amortization, investments grow by SIP + returns. Net worth series = Σ investment values − Σ outstanding principals.
8. **USD**: converted to INR once at projection start using the current `exchange_rates` row; everything projects in INR. No FX drift modeling.
9. **Horizon**: user-entered N months, default 240, with **presets in v1** (5y / 10y / 20y) alongside the input. Chart x-axis in years.
10. **Real values**: the inflation deflator applies to the **whole** net worth series (assets − liabilities), not just assets — the real line is "buying power of my net position today".
11. **Cash**: grows at 0% if `expected_return_bps` is null, still counted in net worth. Cash parked in an interest-bearing account (savings) is just a `cash` investment with `expected_return_bps` set — no new entity. (A future "Account" concept that investments pay into is fog, out of v1 scope.)
12. **EMI**: constant to paisa precision; final installment is the smaller balloon that brings outstanding exactly to 0.

### Function signatures

```ts
// All pure. Money in integer minor units; rates in basis points.
// Time in whole months. Month 0 = today.

type AmortRow = {
  month: number;            // 1-based
  emiMinor: number;         // total paid this month
  interestMinor: number;
  principalMinor: number;   // principal component
  outstandingMinor: number; // after this month's payment
};

function monthlyRate(annualRateBps: number): number;
// annualRateBps / 120000 (full precision float)

function calcEmi(principalMinor: number, annualRateBps: number, tenureMonths: number): number;
// P·r·(1+r)^n / ((1+r)^n − 1), rounded to nearest minor unit

function amortize(
  principalMinor: number,
  annualRateBps: number,
  tenureMonths: number,
  prepayments?: { amountMinor: number; afterMonth: number }[], // ordered; clamped at payoff
): AmortRow[];
// Reduce-tenure mode: EMI stays constant; each prepayment is applied at its month,
// shortening the schedule. Final row's emiMinor is the balloon that zeroes outstanding.

function projectSip(params: {
  currentValueMinor: number;
  sipAmountMinor: number | null;
  sipStartMonth: number;      // 1 if SIP contributes from the first month, per Q5 rule
  expectedReturnBps: number;  // 0 for cash with null rate
  months: number;
}): { nominal: number[]; real: number[] };
// nominal[m] = V[m-1]·(1+r) + sip (contributed per sipStartMonth alignment)
// real[m] = nominal[m] / (1 + annualInflationBps/120000)^m

function projectNetWorth(params: {
  investments: { currentValueMinor: number; sipAmountMinor: number | null;
                 sipDayOfMonth: number | null; expectedReturnBps: number | null }[];
  loans: { principalMinor: number; annualRateBps: number; tenureMonths: number;
           emiMinor: number; monthsElapsed: number }[]; // monthsElapsed = months since start_date
  prepayments: { loanId: number; amountMinor: number; date: string }[];
  months: number;
  annualInflationBps: number; // default 800 (8%)
  usdToInrRateBps: number;    // current exchange_rates row; applied once at start (Q8)
}): {
  nominal: number[];   // net worth per month index 0..months
  real: number[];
  loansClosedByMonth: number[]; // outstanding principal per loan per month (for breakdown)
};
// Per Q7: investments and loans evolve independently.
// USD positions convert once at month 0 via usdToInrRateBps.
// Loans: schedule from amortize(), skipping monthsElapsed months (loan already in progress);
// a loan fully paid before month 0 contributes 0.
// Prepayments: derived from the prepayments table, mapped to month offsets from today.

function deflate(nominal: number[], annualInflationBps: number): number[];
// real[m] = nominal[m] / (1 + annualInflationBps/120000)^m
```

### Edge cases

| Case | Behavior |
|---|---|
| Prepayment > outstanding | Clamps to outstanding; loan closes that month; later prepayments ignored |
| Prepayment dated after payoff | Ignored by engine (API validates) |
| Prepayment dated before today | Offset negative relative to projection start → treat as already-applied; outstanding at month 0 = schedule value at that point |
| Zero-rate loan (`annual_rate_bps = 0`) | `r = 0` → EMI = P/n exactly; no division by zero |
| Zero-rate investment (cash) | Grows 0%, still in net worth |
| SIP day ≤ today's day | First contribution month 1 |
| SIP day > today's day | First contribution month 1 (no partial-month modeling, per Q5) |
| Loan tenure elapsed < monthsElapsed | Outstanding at month 0 = 0; excluded from projection |
| months = 0 | Series of length 1 (current net worth only) |
| SIP + existing corpus | `V[m] = V[m-1]·(1+r) + sip` — SIP added after growth |
| Rounding drift in amortization | Final EMI is the balloon: `outstanding_prev + interest` |
| USD investment | `currentValueMinor` × rate converted once at month 0 |

### Test scenarios (input → expected)

1. **EMI**: P = 5,000,000 paise, 8.5%/yr, 240 mo → EMI = ₹43,391 (rounded), total interest ≈ ₹54.1L
2. **EMI, r=0**: P = 1,200,000, 0%, 12 mo → EMI = 100,000 exactly
3. **Amortization close-out**: any schedule's final row has `outstandingMinor = 0` and `principalMinor = outstanding_prev`
4. **Prepayment reduce-tenure**: 20y loan, ₹5L prepayment at month 12 → tenure shortens, EMI unchanged, total interest < baseline
5. **Prepayment clamp**: outstanding ₹1L, prepayment ₹1.5L → closes that month; second prepayment later → no-op
6. **SIP FV**: 0 corpus, ₹10,000/mo SIP, 12% annual, 10y → ≈ ₹23.2L nominal (FV annuity-due check against known value)
7. **SIP real**: same, 8% inflation → real[120] = nominal[120] / (1.01)^120 ≈ ₹70.6L
8. **Net worth, independent tracks**: 1 loan (EMI amortizing) + 1 investment (SIP growing); verify at every month: `nw[m] = inv[m] − loan_outstanding[m]`
9. **Real deflation consistency**: `real[m] = deflate(nominal, inf)[m]` for the whole series, both sides deflated (Q10)
10. **USD conversion**: USD investment of $10,000 at stored rate 845000 bps → contributes ₹8,45,000 at month 0, then grows at expected return in INR
11. **Purity**: no function touches db/fs/clock — same inputs, same output

### Runtime split (Q6)

- Engine: `src/lib/simulation/` pure module, imports nothing from db or Astro
- Browser islands import it directly for live recompute
- `POST /api/simulate/*` (ticket 04) remain as thin wrappers: load entities from DB → map to engine params → return series. Same function, no duplication.