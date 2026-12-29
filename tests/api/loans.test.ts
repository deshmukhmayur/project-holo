import { beforeEach, describe, expect, test } from "bun:test";
import { createInMemoryDb } from "../../src/db";
import { setDbForTests } from "../../src/db";
import { GET as listLoansRoute, POST as createLoanRoute } from "../../src/pages/api/loans/index";
import { GET as getLoanRoute, DELETE as deleteLoanRoute } from "../../src/pages/api/loans/[id]";
import { POST as addPrepayRoute } from "../../src/pages/api/loans/[id]/prepayments/index";
import { DELETE as deletePrepayRoute } from "../../src/pages/api/loans/[id]/prepayments/[pid]";
import { amortize, calcEmi } from "../../src/lib/simulation/engine";
import { monthsFromNow } from "../dates";

const jsonRequest = (method: string, url: string, body?: unknown) =>
  new Request(url, {
    method,
    headers: body !== undefined ? { "content-type": "application/json" } : {},
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

const ctx = (request: Request, params: Record<string, string> = {}) =>
  ({ request, params, url: new URL(request.url) }) as Parameters<typeof listLoansRoute>[0];

const MONTHS_ELAPSED = 7;
const REMAINING_MONTHS = 240 - MONTHS_ELAPSED;

const loanBody = {
  name: "Home loan",
  principalMinor: 5_000_000,
  currency: "INR",
  annualRateBps: 850,
  tenureMonths: 240,
  startDate: monthsFromNow(-MONTHS_ELAPSED),
  paidBy: "Me",
};

beforeEach(() => {
  const { db } = createInMemoryDb();
  setDbForTests(db);
});

describe("loans API", () => {
  test("POST creates a loan and returns it with 201", async () => {
    const res = await createLoanRoute(ctx(jsonRequest("POST", "http://x/api/loans", loanBody)));
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.principalMinor).toBe(5_000_000);
    expect(body.annualRateBps).toBe(850);
  });

  test("POST with invalid body returns 400 with details", async () => {
    const res = await createLoanRoute(
      ctx(jsonRequest("POST", "http://x/api/loans", { ...loanBody, tenureMonths: -1 })),
    );
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toBe("Validation failed");
  });

  test("GET /:id returns derived EMI and full schedule", async () => {
    const created = await (
      await createLoanRoute(ctx(jsonRequest("POST", "http://x/api/loans", loanBody)))
    ).json();
    const detail = await (
      await getLoanRoute(ctx(jsonRequest("GET", `http://x/api/loans/${created.id}`), { id: String(created.id) }))
    ).json();
    expect(detail.emiMinor).toBe(calcEmi(5_000_000, 850, 240));
    expect(detail.schedule).toHaveLength(REMAINING_MONTHS);
    expect(detail.schedule[0].month).toBe(MONTHS_ELAPSED + 1);
    expect(detail.outstandingMinor).toBeGreaterThan(0);
    expect(detail.paidOff).toBe(false);
    expect(detail.totalInterestMinor).toBeGreaterThan(0);
    expect(detail.interestSavedMinor).toBe(0);
    // every row: interest + principal = emi, and outstanding declines
    for (const row of detail.schedule) {
      expect(row.interestMinor + row.principalMinor).toBe(row.emiMinor);
    }
    const outs = detail.schedule.map((r: { outstandingMinor: number }) => r.outstandingMinor);
    expect([...outs].sort((a, b) => a - b)[0]).toBe(outs[outs.length - 1]);
  });

  test("GET /:id on a missing id returns 404", async () => {
    const res = await getLoanRoute(ctx(jsonRequest("GET", "http://x/api/loans/999"), { id: "999" }));
    expect(res.status).toBe(404);
  });

  test("DELETE removes a loan", async () => {
    const created = await (
      await createLoanRoute(ctx(jsonRequest("POST", "http://x/api/loans", loanBody)))
    ).json();
    const res = await deleteLoanRoute(
      ctx(jsonRequest("DELETE", `http://x/api/loans/${created.id}`), { id: String(created.id) }),
    );
    expect(res.status).toBe(204);
    const gone = await getLoanRoute(ctx(jsonRequest("GET", `http://x/api/loans/${created.id}`), { id: String(created.id) }));
    expect(gone.status).toBe(404);
  });
});

describe("EMIs fall due after each month ends", () => {
  const createStarted = async (monthsAgo: number, tenureMonths: number) =>
    (
      await createLoanRoute(
        ctx(
          jsonRequest("POST", "http://x/api/loans", {
            ...loanBody,
            tenureMonths,
            startDate: monthsFromNow(-monthsAgo),
          }),
        ),
      )
    ).json();
  const getDetail = async (id: number) =>
    (await getLoanRoute(ctx(jsonRequest("GET", `http://x/api/loans/${id}`), { id: String(id) }))).json();

  test("a loan started this month still owes its full principal", async () => {
    const detail = await getDetail((await createStarted(0, 240)).id);
    expect(detail.outstandingMinor).toBe(5_000_000);
    expect(detail.schedule).toHaveLength(240);
  });

  test("a loan stays active until its final EMI is paid", async () => {
    const last = await getDetail((await createStarted(11, 12)).id);
    expect(last.paidOff).toBe(false);
    expect(last.schedule).toHaveLength(1);
    expect(last.outstandingMinor).toBe(last.schedule[0].principalMinor);
    const over = await getDetail((await createStarted(12, 12)).id);
    expect(over.paidOff).toBe(true);
    expect(over.outstandingMinor).toBe(0);
  });

  test("a prepayment in the starting month reduces the balance right away", async () => {
    const loan = await createStarted(0, 240);
    const prepay = (amountMinor: number) =>
      addPrepayRoute(
        ctx(
          jsonRequest("POST", `http://x/api/loans/${loan.id}/prepayments`, {
            amountMinor,
            date: monthsFromNow(0),
          }),
          { id: String(loan.id) },
        ),
      );
    await prepay(500_000);
    expect((await getDetail(loan.id)).outstandingMinor).toBe(4_500_000);
    await prepay(4_500_000);
    const cleared = await getDetail(loan.id);
    expect(cleared.paidOff).toBe(true);
    expect(cleared.schedule).toHaveLength(0);
  });
});

describe("prepayments API", () => {
  const createLoan = async () =>
    (
      await createLoanRoute(ctx(jsonRequest("POST", "http://x/api/loans", loanBody)))
    ).json();

  test("POST records a prepayment and the revised schedule shortens", async () => {
    const loan = await createLoan();
    const res = await addPrepayRoute(
      ctx(
        jsonRequest("POST", `http://x/api/loans/${loan.id}/prepayments`, {
          amountMinor: 500_000,
          date: monthsFromNow(0),
        }),
        { id: String(loan.id) },
      ),
    );
    expect(res.status).toBe(201);
    const prepay = await res.json();
    expect(prepay.amountMinor).toBe(500_000);
    expect(prepay.currency).toBe("INR");

    const detail = await (
      await getLoanRoute(ctx(jsonRequest("GET", `http://x/api/loans/${loan.id}`), { id: String(loan.id) }))
    ).json();
    expect(detail.interestSavedMinor).toBeGreaterThan(0);
    // reduced tenure: shorter than the 233 remaining baseline months
    expect(detail.schedule).toHaveLength(184);
    expect(detail.schedule.length).toBeLessThan(REMAINING_MONTHS);
    // 7 EMIs paid, then the prepayment; the next EMI is still due
    const paid = amortize(5_000_000, 850, 240).slice(0, MONTHS_ELAPSED);
    expect(detail.outstandingMinor).toBe(paid[paid.length - 1].outstandingMinor - 500_000);
  });

  test("prepayment larger than outstanding pays the loan off cleanly", async () => {
    const loan = await createLoan();
    const res = await addPrepayRoute(
      ctx(
        jsonRequest("POST", `http://x/api/loans/${loan.id}/prepayments`, {
          amountMinor: 900_000_000,
          date: monthsFromNow(0),
        }),
        { id: String(loan.id) },
      ),
    );
    expect(res.status).toBe(201);
    const detail = await (
      await getLoanRoute(ctx(jsonRequest("GET", `http://x/api/loans/${loan.id}`), { id: String(loan.id) }))
    ).json();
    expect(detail.paidOff).toBe(true);
    expect(detail.outstandingMinor).toBe(0);
    expect(detail.schedule).toHaveLength(0);
    // paid-off loans leave the active list
    const list = await (await listLoansRoute(ctx(jsonRequest("GET", "http://x/api/loans")))).json();
    expect(list).toHaveLength(0);
    const withPaid = await (
      await listLoansRoute(ctx(jsonRequest("GET", "http://x/api/loans?includePaidOff=1")))
    ).json();
    expect(withPaid).toHaveLength(1);
  });

  test("prepayment currency must match the loan", async () => {
    const loan = await createLoan();
    const res = await addPrepayRoute(
      ctx(
        jsonRequest("POST", `http://x/api/loans/${loan.id}/prepayments`, {
          amountMinor: 100,
          currency: "USD",
          date: monthsFromNow(0),
        }),
        { id: String(loan.id) },
      ),
    );
    expect(res.status).toBe(400);
  });

  test("prepayment before loan start is rejected", async () => {
    const loan = await createLoan();
    const res = await addPrepayRoute(
      ctx(
        jsonRequest("POST", `http://x/api/loans/${loan.id}/prepayments`, {
          amountMinor: 100,
          date: monthsFromNow(-MONTHS_ELAPSED - 1),
        }),
        { id: String(loan.id) },
      ),
    );
    expect(res.status).toBe(400);
  });

  test("DELETE removes a prepayment and the schedule reverts", async () => {
    const loan = await createLoan();
    const prepay = await (
      await addPrepayRoute(
        ctx(
          jsonRequest("POST", `http://x/api/loans/${loan.id}/prepayments`, {
            amountMinor: 500_000,
            date: monthsFromNow(0),
          }),
          { id: String(loan.id) },
        ),
      )
    ).json();
    const res = await deletePrepayRoute(
      ctx(jsonRequest("DELETE", `http://x/api/loans/${loan.id}/prepayments/${prepay.id}`), {
        id: String(loan.id),
        pid: String(prepay.id),
      }),
    );
    expect(res.status).toBe(200);
    const detail = await res.json();
    expect(detail.interestSavedMinor).toBe(0);
    expect(detail.schedule).toHaveLength(REMAINING_MONTHS);
  });

  test("DELETE through a different loan returns 404 and keeps the prepayment", async () => {
    const owner = await createLoan();
    const other = await createLoan();
    const prepay = await (
      await addPrepayRoute(
        ctx(
          jsonRequest("POST", `http://x/api/loans/${owner.id}/prepayments`, {
            amountMinor: 500_000,
            date: monthsFromNow(0),
          }),
          { id: String(owner.id) },
        ),
      )
    ).json();
    const res = await deletePrepayRoute(
      ctx(jsonRequest("DELETE", `http://x/api/loans/${other.id}/prepayments/${prepay.id}`), {
        id: String(other.id),
        pid: String(prepay.id),
      }),
    );
    expect(res.status).toBe(404);
    const detail = await (
      await getLoanRoute(ctx(jsonRequest("GET", `http://x/api/loans/${owner.id}`), { id: String(owner.id) }))
    ).json();
    expect(detail.prepayments.map((p: { id: number }) => p.id)).toEqual([prepay.id]);
  });
});
