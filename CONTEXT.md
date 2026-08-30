# Holo

A household finance companion for a two-person household dealing in INR and USD: track expenses, loans, and investments, and project net worth.

## Language

### Money

**Expense**:
Money spent whose value leaves the model at the moment of purchase. Appears in spending totals, never in net worth.
_Avoid_: Transaction, cost, purchase

**Investment**:
A value-holding instrument Holo tracks after purchase because it contributes to net worth: stocks, mutual funds, fixed deposits, PPF, EPF, RSUs, ESPP, cash.
_Avoid_: Asset, holding, portfolio item

**Loan**:
Formal amortizable debt: a principal, an interest rate, and a tenure. Informal debt (family, friends) is not modeled.
_Avoid_: Debt, borrowing, liability

**Currency**:
A property of every monetary amount — its denomination. Carries no other meaning; funding source is invisible to the model.

**Exchange Rate**:
The conversion factor between INR and USD. Captured per Expense at entry time; the current stored rate is used for valuing USD Investments.
_Avoid_: Conversion, FX rate

**EMI**:
Equated Monthly Installment — the fixed monthly payment on a Loan, computed from principal, monthly interest rate, and tenure.
_Avoid_: Installment, payment

**Prepayment**:
Any payment on a Loan beyond the scheduled EMI, applied to the outstanding principal.
_Avoid_: Extra payment, lump sum

### People

**Contributor**:
A person in the household who can pay an Expense, own an Investment, or make a Prepayment. A freeform label — no accounts, no authentication.
_Avoid_: User, member, owner

### Net worth

**Asset**:
An aggregation label: the sum of all Investment values. Appears only in the Net Worth definition and its breakdown panel — never an entity, field, or navigation item.
_Avoid_: Investment (when speaking of the sum)

**Liability**:
An aggregation label: the sum of all outstanding Loan principals. Appears only in the Net Worth definition and its breakdown panel.
_Avoid_: Debt (when speaking of the sum)

**Net Worth**:
Assets minus Liabilities. Exists as a current snapshot computed from live data and as a projected series from the simulation engine — never as stored history.
_Avoid_: Balance, total worth

### Simulation

**Inflation Rate**:
A user-configurable simulation parameter (default 8%, the long-run Indian CPI average) used to convert nominal future values into today's rupees. Never persisted.
_Avoid_: CPI, cost-of-living

**Nominal Value**:
A projected monetary value in raw future currency units, unadjusted for inflation.

**Real Value**:
A projected monetary value adjusted for inflation — what that money is worth in today's purchasing power. Charts default to real values with a toggle to nominal.
_Avoid_: Today's money, inflation-adjusted (when a single term is needed)

**SIP**:
A Systematic Investment Plan — a monthly contribution that is a property of an Investment (amount plus day of month). There is no SIP without the Investment it feeds.
_Avoid_: Recurring deposit, auto-invest
