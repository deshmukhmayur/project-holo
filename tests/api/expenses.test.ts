import { beforeEach, describe, expect, test } from "bun:test";
import { createInMemoryDb } from "../../src/db";
import { setDbForTests } from "../../src/lib/api/expenses";
import { setDbForTests as setRateDb } from "../../src/lib/api/exchange-rates";
import { GET as listExpensesRoute, POST as createExpenseRoute } from "../../src/pages/api/expenses/index";
import { DELETE as deleteExpenseRoute, PUT as updateExpenseRoute, GET as getExpenseRoute } from "../../src/pages/api/expenses/[id]";
import { GET as getRateRoute, POST as postRateRoute } from "../../src/pages/api/exchange-rates/index";
import { GET as contributorsRoute } from "../../src/pages/api/contributors";
import { getExchangeRate, setFetchForTests } from "../../src/lib/api/exchange-rates";

const jsonRequest = (method: string, url: string, body?: unknown) =>
  new Request(url, {
    method,
    headers: body !== undefined ? { "content-type": "application/json" } : {},
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

const ctx = (request: Request, params: Record<string, string> = {}) =>
  ({ request, params, url: new URL(request.url) }) as Parameters<typeof listExpensesRoute>[0];

const inrExpense = {
  amountMinor: 50000,
  currency: "INR",
  category: "groceries",
  paidBy: "Me",
  date: "2026-08-15",
  description: "Weekly groceries",
};

beforeEach(() => {
  const { db } = createInMemoryDb();
  setDbForTests(db);
  setRateDb(db);
  setFetchForTests(undefined);
});

describe("expenses API", () => {
  test("POST creates an INR expense and returns it with 201", async () => {
    const res = await createExpenseRoute(ctx(jsonRequest("POST", "http://x/api/expenses", inrExpense)));
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.id).toBeGreaterThan(0);
    expect(body.amountMinor).toBe(50000);
    expect(body.capturedRate).toBeNull();
    expect(body.amountInrMinor).toBeNull();
  });

  test("POST with invalid body returns 400 with details", async () => {
    const res = await createExpenseRoute(
      ctx(jsonRequest("POST", "http://x/api/expenses", { amountMinor: -1 })),
    );
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toBe("Validation failed");
    expect(Array.isArray(body.details)).toBe(true);
  });

  test("POST with malformed JSON returns 400", async () => {
    const req = new Request("http://x/api/expenses", { method: "POST", body: "{nope" });
    const res = await createExpenseRoute(ctx(req));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe("Invalid JSON body");
  });

  test("POST USD expense captures the current rate and INR equivalent", async () => {
    await postRateRoute(ctx(jsonRequest("POST", "http://x/api/exchange-rates", { rateBps: 830000 })));
    const res = await createExpenseRoute(
      ctx(
        jsonRequest("POST", "http://x/api/expenses", {
          amountMinor: 10000, // $100.00
          currency: "USD",
          category: "travel",
          paidBy: "Wife",
          date: "2026-08-20",
        }),
      ),
    );
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.capturedRate).toBe(830000);
    expect(body.amountInrMinor).toBe(830000); // ₹8300.00
  });

  test("POST USD expense without stored capture falls back to current stored rate", async () => {
    const res = await createExpenseRoute(
      ctx(
        jsonRequest("POST", "http://x/api/expenses", {
          amountMinor: 10000,
          currency: "USD",
          category: "travel",
          paidBy: "Me",
          date: "2026-08-20",
          capturedRate: 850000,
        }),
      ),
    );
    const body = await res.json();
    expect(body.capturedRate).toBe(850000);
  });

  test("INR expense rejects capturedRate", async () => {
    const res = await createExpenseRoute(
      ctx(jsonRequest("POST", "http://x/api/expenses", { ...inrExpense, capturedRate: 830000 })),
    );
    expect(res.status).toBe(400);
  });

  test("GET lists expenses newest first and filters by month/category/paidBy", async () => {
    await createExpenseRoute(ctx(jsonRequest("POST", "http://x/api/expenses", inrExpense)));
    await createExpenseRoute(
      ctx(
        jsonRequest("POST", "http://x/api/expenses", {
          ...inrExpense,
          date: "2026-07-10",
          category: "dining",
          paidBy: "Wife",
        }),
      ),
    );
    const all = await (await listExpensesRoute(ctx(jsonRequest("GET", "http://x/api/expenses")))).json();
    expect(all).toHaveLength(2);
    expect(all[0].date).toBe("2026-08-15");

    const july = await (
      await listExpensesRoute(ctx(jsonRequest("GET", "http://x/api/expenses?month=2026-07")))
    ).json();
    expect(july).toHaveLength(1);
    expect(july[0].category).toBe("dining");

    const mine = await (
      await listExpensesRoute(ctx(jsonRequest("GET", "http://x/api/expenses?paidBy=Me")))
    ).json();
    expect(mine).toHaveLength(1);

    const dining = await (
      await listExpensesRoute(ctx(jsonRequest("GET", "http://x/api/expenses?category=dining")))
    ).json();
    expect(dining).toHaveLength(1);

    const badRange = await listExpensesRoute(
      ctx(jsonRequest("GET", "http://x/api/expenses?from=2026-08-01&to=2026-07-01")),
    );
    expect(badRange.status).toBe(400);
  });

  test("PUT updates an expense and can re-capture the rate", async () => {
    const created = await (
      await createExpenseRoute(ctx(jsonRequest("POST", "http://x/api/expenses", inrExpense)))
    ).json();
    const res = await updateExpenseRoute(
      ctx(
        jsonRequest("PUT", `http://x/api/expenses/${created.id}`, {
          ...inrExpense,
          amountMinor: 60000,
          currency: "USD",
          capturedRate: 840000,
        }),
        { id: String(created.id) },
      ),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.amountMinor).toBe(60000);
    expect(body.capturedRate).toBe(840000);
    expect(body.amountInrMinor).toBe(5040000); // 60000 cents * 84 = 5040000 paise
  });

  test("PUT on a missing id returns 404", async () => {
    const res = await updateExpenseRoute(
      ctx(jsonRequest("PUT", "http://x/api/expenses/999", inrExpense), { id: "999" }),
    );
    expect(res.status).toBe(404);
  });

  test("DELETE removes an expense; second delete 404s", async () => {
    const created = await (
      await createExpenseRoute(ctx(jsonRequest("POST", "http://x/api/expenses", inrExpense)))
    ).json();
    const res = await deleteExpenseRoute(ctx(jsonRequest("DELETE", `http://x/api/expenses/${created.id}`), { id: String(created.id) }));
    expect(res.status).toBe(204);
    const again = await deleteExpenseRoute(ctx(jsonRequest("DELETE", `http://x/api/expenses/${created.id}`), { id: String(created.id) }));
    expect(again.status).toBe(404);
  });

  test("GET /:id returns the expense or 404", async () => {
    const created = await (
      await createExpenseRoute(ctx(jsonRequest("POST", "http://x/api/expenses", inrExpense)))
    ).json();
    const found = await getExpenseRoute(ctx(jsonRequest("GET", `http://x/api/expenses/${created.id}`), { id: String(created.id) }));
    expect(found.status).toBe(200);
    expect((await found.json()).id).toBe(created.id);
    const missing = await getExpenseRoute(ctx(jsonRequest("GET", "http://x/api/expenses/424242"), { id: "424242" }));
    expect(missing.status).toBe(404);
  });

  test("GET /api/contributors returns distinct freeform labels", async () => {
    await createExpenseRoute(ctx(jsonRequest("POST", "http://x/api/expenses", inrExpense)));
    await createExpenseRoute(ctx(jsonRequest("POST", "http://x/api/expenses", { ...inrExpense, paidBy: "Wife" })));
    await createExpenseRoute(ctx(jsonRequest("POST", "http://x/api/expenses", { ...inrExpense, paidBy: "Me" })));
    const res = await contributorsRoute(ctx(jsonRequest("GET", "http://x/api/contributors")));
    expect(await res.json()).toEqual(["Me", "Wife"]);
  });
});

describe("exchange rates API", () => {
  test("GET returns the seeded singleton", async () => {
    const res = await getRateRoute(ctx(jsonRequest("GET", "http://x/api/exchange-rates")));
    const body = await res.json();
    expect(body.id).toBe(1);
    expect(body.rateBps).toBe(830000);
  });

  test("POST with rateBps sets a manual rate", async () => {
    const res = await postRateRoute(ctx(jsonRequest("POST", "http://x/api/exchange-rates", { rateBps: 855000 })));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.rateBps).toBe(855000);
    expect(body.source).toBe("manual");
  });

  test("POST with invalid body returns 400", async () => {
    const res = await postRateRoute(ctx(jsonRequest("POST", "http://x/api/exchange-rates", { rateBps: "lots" })));
    expect(res.status).toBe(400);
  });

  test("POST with empty body fetches from Frankfurter", async () => {
    setFetchForTests((async () => new Response("offline", { status: 503 })) as unknown as typeof fetch);
    const res = await postRateRoute(
      ctx(jsonRequest("POST", "http://x/api/exchange-rates", {})),
    );
    const body = await res.json();
    expect(body.fellBack).toBe(true); // no network in tests
    expect(body.source).toBe("fallback");
    // last-known rate preserved
    expect(body.rateBps).toBe(830000);
    expect((await getExchangeRate()).rateBps).toBe(830000);
  });

  test("POST with successful fetch stores the frankfurter rate", async () => {
    setFetchForTests((async () =>
      new Response(JSON.stringify({ rates: { INR: 87.42 } }), { status: 200 })) as unknown as typeof fetch);
    const { fetchExchangeRate } = await import("../../src/lib/api/exchange-rates");
    const result = await fetchExchangeRate();
    expect(result.fellBack).toBe(false);
    expect(result.rateBps).toBe(874200);
    expect((await getExchangeRate()).rateBps).toBe(874200);
  });
});
