# Sketch page mockups

Type: prototype
Status: resolved
Blocked by: 02

## Question

Create rough sketches (ASCII-art or quick drawn layouts) for each page in Holo v1. Focus on layout, not visual design — what goes where, not what color it is. The schema from ticket 02 tells you what data exists on each page.

Pages to sketch:

1. **`/expenses`** — list of expenses for the current month, filterable by category and contributor (you/wife). "Add expense" button opens a form (inline or modal?). Monthly total at the top. CSV export button.

2. **`/loans`** — list of all loans with key stats (outstanding, EMI, months remaining). "Add loan" button.

3. **`/loans/:id`** — loan detail page. Three sections: (a) loan details + edit, (b) amortization chart (uPlot stacked bar: interest vs. principal over time), (c) prepayment simulator (form: enter amount + date → see impact on tenure and interest saved). This is the richest page.

4. **`/investments`** — list of investments grouped by type (stocks, mutual funds, etc.). Each shows current value, expected return, monthly SIP. "Add investment" button.

5. **`/net-worth`** — dashboard. Current net worth number (assets − liabilities), a line chart showing net worth trend over time (projected, with both nominal and real/inflation-adjusted lines or a toggle), an inflation rate input (default 8%, per ticket 01), and a breakdown panel (investments by type, loans by lender). This is the "home" page.

6. **`/simulate`** — two tabs or sections: (a) Prepayment simulator (select a loan, enter prepayments, see chart), (b) SIP simulator (enter lump sum + monthly SIP + expected return + duration + inflation rate, see projected corpus with nominal vs real comparison). Results rendered as a chart.

Questions to resolve:

- **Navigation**: sidebar? Top nav? Bottom tabs (mobile-first)? The PWA needs to work on both desktop and phone.
- **Home page**: is `/net-worth` the home page, or is there a separate landing/dashboard?
- **Add forms**: modals or dedicated pages? Modals feel faster for quick entry; dedicated pages are simpler.
- **Mobile layout**: stacked (one column) with a bottom nav bar?
- **Empty states**: what does each page show when there's no data yet?

Deliverable: one ASCII-art layout per page showing component positions, plus a navigation structure.
## Answer

Decided in conversation (ASCII sketches above validated):

- **Navigation**: left sidebar on desktop; fixed bottom tab bar on mobile. Same 5 items: Net Worth, Expenses, Loans, Investments, Simulate.
- **Home page**: `/net-worth` is the home page (`/` renders the net-worth dashboard).
- **Add forms**: modal for expenses (quick entry); dedicated pages for loans and investments (richer forms).
- **Per-page layouts**: as sketched above — monthly total + filters on /expenses; details + amortization (uPlot stacked interest/principal bars) + inline prepayment simulator on /loans/:id; grouped-by-type list on /investments; net-worth number + nominal/real line chart + inflation input + breakdown panel on /net-worth; tab toggle (Prepayment | SIP) with form-beside-chart on /simulate.
- **Empty states**: helpful CTAs per page (e.g., /net-worth: "Add an investment or loan…"; /loans: "No loans. Congrats?" + Add button).
- **Mobile**: single-column stacking; bottom tab bar; /simulate form stacks above chart.

Prototyped as ASCII only — no interactive HTML needed.
