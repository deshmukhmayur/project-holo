# 10: Expenses, Contributors, and Exchange Rates

**What to build:** A household member can record, browse, filter, and delete Expenses. Every Expense has amount, category, date, Currency, and Contributor. USD Expenses capture the Exchange Rate at entry time (editable per-Expense), and can be read back in INR. Contributors are freeform labels, addable on the fly. The single-row Exchange Rate record supports manual set plus a manual Frankfurter fetch with last-known-rate fallback and a visible staleness indicator. End-to-end: add-expense modal, filterable expense list, rate controls.

**Blocked by:** 09.

**Status:** ready-for-agent

- [ ] Create/read/update/delete Expenses over the API with zod-validated bodies, money as minor-unit integers
- [ ] Filter Expenses by date range, category, and Contributor
- [ ] Contributor CRUD as freeform labels; pickable in the add-expense modal
- [ ] USD Expense entry captures the current Exchange Rate; CHECK constraint enforces capture; rate editable per-Expense
- [ ] Manual exchange-rate set and manual Frankfurter fetch via one endpoint, with last-known-rate fallback on fetch failure
- [ ] Rate staleness visible in the UI
- [ ] API route tests pass against in-memory SQLite: CRUD round-trips, error shapes/status codes, rate fallback behavior
