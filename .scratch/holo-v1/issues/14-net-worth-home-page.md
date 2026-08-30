# 14: Net Worth home page

**What to build:** `/net-worth` becomes the home page: the current Net Worth snapshot — Assets (sum of Investment values) minus Liabilities (sum of outstanding Loan principals) — with a breakdown panel. USD Investments are valued at the current stored Exchange Rate. The dashboard reflects every Expense-side exclusion (Expenses never appear in Net Worth).

**Blocked by:** 10, 11, 13.

**Status:** ready-for-agent

- [ ] `GET /api/net-worth` returns the full dashboard snapshot
- [ ] `/net-worth` is the home page with Assets/Liabilities breakdown panel
- [ ] USD Investments valued at the current stored Exchange Rate
- [ ] Empty states sketched in ticket 05's mockups are implemented
- [ ] API tests cover snapshot math including multi-currency valuation
