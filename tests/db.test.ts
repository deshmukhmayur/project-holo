import { describe, expect, test } from "bun:test";
import { createInMemoryDb } from "../src/db";
import { exchangeRates } from "../src/db/schema";

describe("db", () => {
  test("in-memory db applies DDL and seeds exchange rate", () => {
    const { db } = createInMemoryDb();
    const rate = db.select().from(exchangeRates).all();
    expect(rate).toHaveLength(1);
    expect(rate[0].id).toBe(1);
    expect(rate[0].rateBps).toBe(830000);
    expect(rate[0].source).toBe("manual");
  });

  test("CHECK constraints are enforced", () => {
    const { db } = createInMemoryDb();
    const insert = () => db.insert(exchangeRates).values({ id: 2, rateBps: 1 }).run();
    expect(insert).toThrow();
  });
});
