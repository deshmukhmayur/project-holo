import { beforeEach, describe, expect, test } from "bun:test";
import { createInMemoryDb, setDbForTests } from "../../src/db";
import { GET as snapshotRoute } from "../../src/pages/api/net-worth";
import { POST as createExpenseRoute } from "../../src/pages/api/expenses/index";
import { POST as createLoanRoute } from "../../src/pages/api/loans/index";
import { POST as addPrepayRoute } from "../../src/pages/api/loans/[id]/prepayments/index";
import { POST as createInvestmentRoute } from "../../src/pages/api/investments/index";
import { POST as setRateRoute } from "../../src/pages/api/exchange-rates/index";
import { monthsFromNow } from "../dates";

const jsonRequest = (method: string, url: string, body?: unknown) =>
  new Request(url, {
    method,
    headers: body !== undefined ? { "content-type": "application/json" } : {},
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

const ctx = (request: Request, params: Record<string, string> = {}) =>
  ({ request, params, url: new URL(request.url) }) as Parameters<typeof snapshotRoute>[0];

const created = async (res: Response) => res.json();

beforeEach(() => {
  const { db } = createInMemoryDb();
  setDbForTests(db);
});

describe("net-worth API", () => {
  test("empty household: zero snapshot", async () => {
    const res = await snapshotRoute(ctx(jsonRequest("GET", "http://x/api/net-worth")));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      netWorthMinor: 0,
      assetsMinor: 0,
      liabilitiesMinor: 0,
      investmentsByType: {},
      loansByLender: {},
    });
  });

  test("snapshot math with multi-currency valuation", async () => {
    // rate: 85.00 INR/USD
    await setRateRoute(ctx(jsonRequest("POST", "http://x/api/exchange-rates", { rateBps: 850000 })));

    // investments: ₹10,00,000 mutual fund + $1,000 cash = ₹85,000 at 85.00
    await createInvestmentRoute(
      ctx(
        jsonRequest("POST", "http://x/api/investments", {
          name: "MF",
          currentValueMinor: 10_000_000, // ₹10,00,000
          currency: "INR",
          type: "mutual_fund",
          startDate: "2026-01-01",
          paidBy: "Me",
        }),
      ),
    );
    await createInvestmentRoute(
      ctx(
        jsonRequest("POST", "http://x/api/investments", {
          name: "Savings",
          currentValueMinor: 100_000, // $1,000
          currency: "USD",
          type: "cash",
          startDate: "2026-01-01",
          paidBy: "Wife",
        }),
      ),
    );

    // loan: ₹20,00,000 principal at 8.5% over 240 months, started 7 months ago
    await createLoanRoute(
      ctx(
        jsonRequest("POST", "http://x/api/loans", {
          name: "Home",
          principalMinor: 20_000_000,
          currency: "INR",
          annualRateBps: 850,
          tenureMonths: 240,
          startDate: monthsFromNow(-7),
          paidBy: "Me",
        }),
      ),
    );

    const snap = await created(await snapshotRoute(ctx(jsonRequest("GET", "http://x/api/net-worth"))));
    expect(snap.assetsMinor).toBe(10_000_000 + 8_500_000);
    expect(snap.investmentsByType).toMatchObject({ mutual_fund: 10_000_000, cash: 8_500_000 });
    expect(snap.liabilitiesMinor).toBeGreaterThan(0);
    expect(snap.loansByLender).toMatchObject({ Me: snap.liabilitiesMinor });
    expect(snap.netWorthMinor).toBe(snap.assetsMinor - snap.liabilitiesMinor);
  });

  test("USD rate change re-values USD investments on the fly", async () => {
    await createInvestmentRoute(
      ctx(
        jsonRequest("POST", "http://x/api/investments", {
          name: "Savings",
          currentValueMinor: 100_000, // $1,000
          currency: "USD",
          type: "cash",
          startDate: "2026-01-01",
          paidBy: "Me",
        }),
      ),
    );
    await setRateRoute(ctx(jsonRequest("POST", "http://x/api/exchange-rates", { rateBps: 900000 })));
    let snap = await created(await snapshotRoute(ctx(jsonRequest("GET", "http://x/api/net-worth"))));
    expect(snap.assetsMinor).toBe(9_000_000); // $1,000 at ₹90.00

    await setRateRoute(ctx(jsonRequest("POST", "http://x/api/exchange-rates", { rateBps: 800000 })));
    snap = await created(await snapshotRoute(ctx(jsonRequest("GET", "http://x/api/net-worth"))));
    expect(snap.assetsMinor).toBe(8_000_000); // $1,000 at ₹80.00
  });

  test("expenses never appear in net worth; paid-off loans leave liabilities", async () => {
    await createExpenseRoute(
      ctx(
        jsonRequest("POST", "http://x/api/expenses", {
          amountMinor: 500_000,
          currency: "INR",
          category: "dining",
          paidBy: "Me",
          date: monthsFromNow(0),
        }),
      ),
    );
    const loan = await created(
      await createLoanRoute(
        ctx(
          jsonRequest("POST", "http://x/api/loans", {
            name: "Car",
            principalMinor: 5_000_000,
            currency: "INR",
            annualRateBps: 900,
            tenureMonths: 60,
            startDate: monthsFromNow(-7),
            paidBy: "Me",
          }),
        ),
      ),
    );
    // prepay the entire outstanding away
    await addPrepayRoute(
      ctx(
        jsonRequest("POST", `http://x/api/loans/${loan.id}/prepayments`, {
          amountMinor: 100_000_000,
          date: monthsFromNow(0),
        }),
        { id: String(loan.id) },
      ),
    );
    const snap = await created(await snapshotRoute(ctx(jsonRequest("GET", "http://x/api/net-worth"))));
    expect(snap.assetsMinor).toBe(0);
    expect(snap.liabilitiesMinor).toBe(0);
    expect(snap.netWorthMinor).toBe(0);
  });
});
