# 11: Loans and amortization

**What to build:** A household member can add a formal Loan (principal, annual interest rate, tenure in months) and see the full derived amortization: the EMI, and a month-by-month schedule splitting each EMI into interest and principal components with the outstanding principal. The engine's EMI and amortization functions (per-row rounding, balloon final payment) land here and are tested directly.

**Blocked by:** 09.

**Status:** ready-for-agent

- [ ] Create/read/delete Loans over the API (rates in basis points, money in minor units)
- [ ] EMI derived from principal, rate, and tenure
- [ ] Month-by-month amortization schedule view: interest component, principal component, outstanding principal
- [ ] Balloon final payment rounding handled; no negative balances
- [ ] Loan marked fully paid leaves active views
- [ ] Engine tests cover EMI math and schedule edge cases from the ticket-03 scenario list
