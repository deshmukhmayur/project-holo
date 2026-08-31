import { beforeEach, describe, expect, test } from "bun:test";
import { createInMemoryDb, setDbForTests } from "../../src/db";
import { GET as exportRoute } from "../../src/pages/api/expenses/export.csv";
import { POST as createRoute } from "../../src/pages/api/expenses/index";
import { POST as setRateRoute } from "../../src/pages/api/exchange-rates/index";

const jsonRequest = (method: string, url: string, body?: unknown) =>
  new Request(url, {
    method,
    headers: body !== undefined ? { "content-type": "application/json" } : {},
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

const ctx = (request: Request) =>
  ({ request, params: {}, url: new URL(request.url) }) as Parameters<typeof exportRoute>[0];

beforeEach(() => {
  const { db } = createInMemoryDb();
  setDbForTests(db);
});

const seed = async () => {
  await createRoute(
    ctx(
      jsonRequest("POST", "http://x/api/expenses", {
        amountMinor: 50000,
        currency: "INR",
        category: "groceries",
        paidBy: "Me",
        date: "2026-08-15",
        description: 'Weekly "big" shop',
      }),
    ),
  );
  await setRateRoute(ctx(jsonRequest("POST", "http://x/api/exchange-rates", { rateBps: 850000 })));
  await createRoute(
    ctx(
      jsonRequest("POST", "http://x/api/expenses", {
        amountMinor: 10000,
        currency: "USD",
        category: "travel",
        paidBy: "Wife",
        date: "2026-07-20",
      }),
    ),
  );
};

describe("GET /api/expenses/export.csv", () => {
  test("exports all expenses with INR equivalents", async () => {
    await seed();
    const res = await exportRoute(ctx(jsonRequest("GET", "http://x/api/expenses/export.csv")));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/csv");
    const text = await res.text();
    const rows = text.trim().split("\n");
    expect(rows[0]).toBe(
      "id,date,category,paid_by,currency,amount,amount_inr,captured_rate,description",
    );
    expect(rows).toHaveLength(3);
    // newest first, matching the JSON list ordering
    expect(rows[1]).toContain('2026-08-15,groceries,Me,INR,500,,,"Weekly ""big"" shop"');
    expect(rows[2]).toContain("2026-07-20,travel,Wife,USD,100,8500,85");
  });

  test("honors the shared filters", async () => {
    await seed();
    const res = await exportRoute(
      ctx(jsonRequest("GET", "http://x/api/expenses/export.csv?month=2026-07")),
    );
    const rows = (await res.text()).trim().split("\n");
    expect(rows).toHaveLength(2);
    expect(rows[1]).toContain("travel");
  });

  test("empty result still emits the header", async () => {
    const res = await exportRoute(
      ctx(jsonRequest("GET", "http://x/api/expenses/export.csv?paidBy=Nobody")),
    );
    expect(await res.text()).toMatch(/^id,date,category/);
  });

  test("invalid filters return 400", async () => {
    const res = await exportRoute(
      ctx(jsonRequest("GET", "http://x/api/expenses/export.csv?month=nope")),
    );
    expect(res.status).toBe(400);
  });
});
