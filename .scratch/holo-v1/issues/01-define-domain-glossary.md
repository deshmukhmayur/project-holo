# Define the domain glossary

Type: grilling
Status: resolved

## Question

Define the canonical vocabulary for Holo and write `CONTEXT.md`. Pin down each term with a precise, one-paragraph definition — no implementation detail, no schema, no UI. Stress-test with edge cases.

Terms to define:

- **Expense**: what makes something an expense vs. an investment? Boundary: buying groceries is an expense; buying a mutual fund is not. What about buying a laptop — expense or depreciating asset?
- **Loan**: is this only external debt (bank loans) or also informal debt (borrowed from family)?
- **Investment**: the catch-all for stocks, mutual funds, FDs, PPF, EPF, RSUs, ESPP, cash. What unifies them — they are value-holding instruments with an expected return?
- **Asset** vs **Liability**: do we use these terms, or the more concrete Expense/Loan/Investment?
- **Net Worth**: Assets minus Liabilities. Is it a point-in-time snapshot, a time series, or both?
- **Contributor**: the `paid_by` field. Is this a person who spends money, invests money, or both?
- **SIP**: a recurring investment contribution. Is it a property of an Investment, or a standalone concept?
- **Prepayment**: an extra payment on a Loan beyond the scheduled EMI.
- **EMI**: Equated Monthly Installment. Formula and definition.
- **Currency**: INR, USD. Is currency a property of monetary amounts only, or does it carry semantic weight (e.g., "this loan must be repaid in INR")?
- **Exchange Rate**: a user-provided or fetched conversion factor between two currencies at a point in time.
- **Inflation Rate**: an annual percentage representing the erosion of purchasing power over time. User-configurable simulation parameter (not a persisted entity). Defaults to a reasonable Indian CPI estimate (~6%). Used to convert nominal future values into today's rupees.
- **Real vs Nominal Value**: nominal is the raw projected number. Real is the inflation-adjusted number, i.e., what that money is worth in today's purchasing power. The simulation engine outputs both; charts default to real values with a toggle to nominal.

Also: is there a top-level term for "anything with a monetary value" (Expense, Loan, Investment all share this trait)? Does that concept need a name?

Write `CONTEXT.md` at the repo root as the output.
## Answer

All terms resolved via grilling; written to [CONTEXT.md](../../../CONTEXT.md). Key decisions beyond the draft definitions:

- **Expense/Investment boundary**: the *value-tracking rule* — an Investment is anything whose value Holo tracks after purchase (appears in net worth); an Expense leaves the model at purchase. The laptop is an Expense. "Depreciating asset" noted as a future concept, out of scope for v1.
- **Umbrella term**: none. Expense, Loan, Investment are the only concrete nouns; no "Holding"/"Money Item" term.
- **Loan**: formal amortizable debt only. User holds no informal debt; informal debt is out of scope.
- **Asset/Liability**: aggregation labels only (Σ Investment values / Σ outstanding Loan principals), used solely in the Net Worth definition and the `/net-worth` breakdown panel. Not entities.
- **Net Worth**: current snapshot + projected series (nominal and real). No historical tracking in v1. Caveat recorded on the map: loans are exactly reconstructible from amortization math; investment values are not (no historical valuations stored) — history would require periodic snapshots.
- **Contributor**: pays, owns, prepayments — all three. Freeform string, no accounts.
- **SIP**: a property of an Investment, never a standalone entity.
- **Currency**: a property of every monetary amount, nothing more; no funding-vs-repayment distinction.
- **Exchange Rate**: captured per Expense at entry time; current stored rate used for valuing USD Investments (user's refinement of the global-read-time proposal). Single INR↔USD pair.
- **Inflation Rate**: default changed to **8%** (user's estimate of long-run Indian CPI average). Tickets 02/03/05 updated accordingly.
