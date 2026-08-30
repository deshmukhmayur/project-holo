# 13: Investments and SIPs

**What to build:** A household member can add, update, and delete Investments — current value, Currency, expected return, category (stocks, mutual funds, FD, PPF, EPF, cash…) — and attach a SIP (monthly amount plus day of month, constrained 1–28). Values are editable whenever the household checks the portal.

**Blocked by:** 09.

**Status:** ready-for-agent

- [ ] Investment CRUD over the API with fractional REAL shares and basis-point returns
- [ ] SIP attachable to an Investment (amount + day of month); CHECK constraint caps SIP day at 1–28
- [ ] Investment value editable
- [ ] API tests cover CRUD round-trips and SIP constraint violations
