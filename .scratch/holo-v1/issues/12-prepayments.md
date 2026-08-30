# 12: Prepayments

**What to build:** A household member can record a Prepayment against a Loan and see the revised amortization: reduced tenure (clamped at payoff — a prepayment larger than the outstanding principal simply pays the loan off) and total interest saved. End-to-end: prepayment entry on the loan page, revised schedule, interest-saved figure.

**Blocked by:** 11.

**Status:** ready-for-agent

- [ ] Record a Prepayment against a Loan via the API
- [ ] Revised schedule shows reduced tenure
- [ ] Total interest saved displayed
- [ ] Prepayment ≥ outstanding principal pays the loan off cleanly (no negative balances)
- [ ] Engine tests cover prepayment clamping from the ticket-03 scenario list
