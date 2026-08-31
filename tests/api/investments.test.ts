import { beforeEach, describe, expect, test } from "bun:test";
import { createInMemoryDb, setDbForTests } from "../../src/db";
import { GET as listRoute, POST as createRoute } from "../../src/pages/api/investments/index";
import { DELETE as deleteRoute, GET as getRoute, PUT as updateRoute } from "../../src/pages/api/investments/[id]";

const jsonRequest = (method: string, url: string, body?: unknown) =>
  new Request(url, {
    method,
    headers: body !== undefined ? { "content-type": "application/json" } : {},
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

const ctx = (request: Request, params: Record<string, string> = {}) =>
  ({ request, params, url: new URL(request.url) }) as Parameters<typeof listRoute>[0];

const base = {
  name: "Index fund",
  currentValueMinor: 1_500_000,
  currency: "INR",
  type: "mutual_fund",
  expectedReturnBps: 1200,
  startDate: "2026-01-01",
  paidBy: "Me",
};

beforeEach(() => {
  const { db } = createInMemoryDb();
  setDbForTests(db);
});

describe("investments API", () => {
  test("POST creates an investment and returns it with 201", async () => {
    const res = await createRoute(ctx(jsonRequest("POST", "http://x/api/investments", base)));
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.currentValueMinor).toBe(1_500_000);
    expect(body.sipAmountMinor).toBeNull();
  });

  test("POST with fractional REAL shares round-trips", async () => {
    const body = { ...base, type: "stock", shares: 12.345678, name: "AAPL" };
    const created = await (
      await createRoute(ctx(jsonRequest("POST", "http://x/api/investments", body)))
    ).json();
    expect(created.shares).toBeCloseTo(12.345678, 6);
    const fetched = await (
      await getRoute(ctx(jsonRequest("GET", `http://x/api/investments/${created.id}`), { id: String(created.id) }))
    ).json();
    expect(fetched.shares).toBeCloseTo(12.345678, 6);
  });

  test("SIP requires both amount and day; day 1–28 enforced", async () => {
    const amountOnly = await createRoute(
      ctx(jsonRequest("POST", "http://x/api/investments", { ...base, sipAmountMinor: 10000, sipDayOfMonth: null })),
    );
    expect(amountOnly.status).toBe(400);

    const day29 = await createRoute(
      ctx(jsonRequest("POST", "http://x/api/investments", { ...base, sipAmountMinor: 10000, sipDayOfMonth: 29 })),
    );
    expect(day29.status).toBe(400);

    const day28 = await createRoute(
      ctx(jsonRequest("POST", "http://x/api/investments", { ...base, sipAmountMinor: 10000, sipDayOfMonth: 28 })),
    );
    expect(day28.status).toBe(201);
  });

  test("CHECK constraint backs the SIP day cap at the database level", async () => {
    const { db } = createInMemoryDb();
    const insert = () =>
      db.run(
        "insert into investments (current_value_minor, currency, type, sip_amount_minor, sip_day_of_month, start_date, paid_by) values (1, 'INR', 'cash', 100, 29, '2026-01-01', 'x')",
      );
    expect(insert).toThrow();
  });

  test("PUT updates the value (portal check-in) and SIP", async () => {
    const created = await (
      await createRoute(ctx(jsonRequest("POST", "http://x/api/investments", base)))
    ).json();
    const res = await updateRoute(
      ctx(
        jsonRequest("PUT", `http://x/api/investments/${created.id}`, {
          ...base,
          currentValueMinor: 1_650_000,
          sipAmountMinor: 250_000,
          sipDayOfMonth: 5,
        }),
        { id: String(created.id) },
      ),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.currentValueMinor).toBe(1_650_000);
    expect(body.sipAmountMinor).toBe(250_000);
    expect(body.sipDayOfMonth).toBe(5);
  });

  test("PUT on a missing id returns 404", async () => {
    const res = await updateRoute(
      ctx(jsonRequest("PUT", "http://x/api/investments/999", base), { id: "999" }),
    );
    expect(res.status).toBe(404);
  });

  test("DELETE removes an investment; second delete 404s", async () => {
    const created = await (
      await createRoute(ctx(jsonRequest("POST", "http://x/api/investments", base)))
    ).json();
    const res = await deleteRoute(
      ctx(jsonRequest("DELETE", `http://x/api/investments/${created.id}`), { id: String(created.id) }),
    );
    expect(res.status).toBe(204);
    const again = await deleteRoute(
      ctx(jsonRequest("DELETE", `http://x/api/investments/${created.id}`), { id: String(created.id) }),
    );
    expect(again.status).toBe(404);
  });

  test("GET lists investments", async () => {
    await createRoute(ctx(jsonRequest("POST", "http://x/api/investments", base)));
    await createRoute(
      ctx(
        jsonRequest("POST", "http://x/api/investments", {
          ...base,
          name: "Emergency cash",
          type: "cash",
          expectedReturnBps: null,
        }),
      ),
    );
    const list = await (await listRoute(ctx(jsonRequest("GET", "http://x/api/investments")))).json();
    expect(list).toHaveLength(2);
    expect(list.map((i: { type: string }) => i.type).sort()).toEqual(["cash", "mutual_fund"]);
  });
});
