import { beforeEach, describe, expect, test } from "bun:test";
import { createInMemoryDb, setDbForTests } from "../../src/db";
import { POST as createLoanRoute } from "../../src/pages/api/loans/index";
import { POST as createInvestmentRoute } from "../../src/pages/api/investments/index";
import { GET as snapshotRoute } from "../../src/pages/api/net-worth";
import { POST as simulateRoute } from "../../src/pages/api/simulate/net-worth";
import { monthsFromNow } from "../dates";

const jsonRequest = (method: string, url: string, body?: unknown) =>
  new Request(url, {
    method,
    headers: body !== undefined ? { "content-type": "application/json" } : {},
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

const ctx = (request: Request, params: Record<string, string> = {}) =>
  ({ request, params, url: new URL(request.url) }) as Parameters<typeof simulateRoute>[0];

beforeEach(() => {
  const { db } = createInMemoryDb();
  setDbForTests(db);
});

describe("POST /api/simulate/net-worth", () => {
  test("returns series of length months + 1 with today's snapshot at index 0", async () => {
    await createLoanRoute(
      ctx(
        jsonRequest("POST", "http://x/api/loans", {
          name: "Home",
          principalMinor: 5_000_000,
          currency: "INR",
          annualRateBps: 850,
          tenureMonths: 240,
          startDate: monthsFromNow(0),
          paidBy: "Me",
        }),
      ),
    );
    await createInvestmentRoute(
      ctx(
        jsonRequest("POST", "http://x/api/investments", {
          name: "MF",
          currentValueMinor: 10_000_000,
          currency: "INR",
          type: "mutual_fund",
          sipAmountMinor: 250_000,
          sipDayOfMonth: 5,
          expectedReturnBps: 1200,
          startDate: monthsFromNow(0),
          paidBy: "Me",
        }),
      ),
    );
    const res = await simulateRoute(
      ctx(jsonRequest("POST", "http://x/api/simulate/net-worth", { months: 120 })),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.nominal).toHaveLength(121);
    expect(body.real).toHaveLength(121);
    expect(body.assets).toHaveLength(121);
    expect(body.liabilities).toHaveLength(121);
    // real deflates at the default 8%: real[120] < nominal[120]
    expect(body.real[120]).toBeLessThan(body.nominal[120]);
    expect(body.nominal[0]).toBe(10_000_000 - body.liabilities[0]);
  });

  test("simulated prepayments change the series without persisting", async () => {
    await createLoanRoute(
      ctx(
        jsonRequest("POST", "http://x/api/loans", {
          name: "Home",
          principalMinor: 5_000_000,
          currency: "INR",
          annualRateBps: 850,
          tenureMonths: 240,
          startDate: monthsFromNow(0),
          paidBy: "Me",
        }),
      ),
    );
    const base = await (
      await simulateRoute(ctx(jsonRequest("POST", "http://x/api/simulate/net-worth", { months: 120 })))
    ).json();
    const prepaid = await (
      await simulateRoute(
        ctx(
          jsonRequest("POST", "http://x/api/simulate/net-worth", {
            months: 120,
            simulatedPrepayments: [{ loanId: 1, amountMinor: 500_000, date: monthsFromNow(5) }],
          }),
        ),
      )
    ).json();
    expect(prepaid.nominal[120]).toBeGreaterThan(base.nominal[120]);

    // nothing persisted: running base again gives the same series
    const again = await (
      await simulateRoute(ctx(jsonRequest("POST", "http://x/api/simulate/net-worth", { months: 120 })))
    ).json();
    expect(again.nominal).toEqual(base.nominal);
  });

  test("invalid body returns 400", async () => {
    const res = await simulateRoute(ctx(jsonRequest("POST", "http://x/api/simulate/net-worth", { months: -5 })));
    expect(res.status).toBe(400);
  });
});

describe("stored prepayments in projections", () => {
  const createLoan = async () =>
    (
      await createLoanRoute(
        ctx(
          jsonRequest("POST", "http://x/api/loans", {
            name: "Home",
            principalMinor: 5_000_000,
            currency: "INR",
            annualRateBps: 850,
            tenureMonths: 240,
            startDate: monthsFromNow(0),
            paidBy: "Me",
          }),
        ),
      )
    ).json();

  test("recorded prepayments alter the projection", async () => {
    const loan = await createLoan();
    const base = await (
      await simulateRoute(ctx(jsonRequest("POST", "http://x/api/simulate/net-worth", { months: 120 })))
    ).json();
    const addPrepay = (await import("../../src/pages/api/loans/[id]/prepayments/index")).POST;
    const res = await addPrepay(
      ctx(
        jsonRequest("POST", `http://x/api/loans/${loan.id}/prepayments`, {
          amountMinor: 500_000,
          date: monthsFromNow(0),
        }),
        { id: String(loan.id) },
      ) as never,
    );
    expect(res.status).toBe(201);
    const withPrepay = await (
      await simulateRoute(ctx(jsonRequest("POST", "http://x/api/simulate/net-worth", { months: 120 })))
    ).json();
    // month 0 of the projection matches the net worth snapshot
    const snap = await (await snapshotRoute(ctx(jsonRequest("GET", "http://x/api/net-worth")))).json();
    expect(base.liabilities[0]).toBe(5_000_000);
    expect(withPrepay.liabilities[0]).toBe(4_500_000);
    expect(snap.liabilitiesMinor).toBe(4_500_000);
    // the recorded prepayment is baked into the projected liabilities
    expect(withPrepay.liabilities[120]).toBeLessThan(base.liabilities[120]);
  });
});
