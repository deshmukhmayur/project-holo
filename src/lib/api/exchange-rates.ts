import { eq } from "drizzle-orm";
import { getDb } from "../../db";
import type { DB } from "../../db";
import { exchangeRates } from "../../db/schema";

let testDb: DB | undefined;

/** Test seam: use an in-memory database instead of the file-backed one. */
export function setDbForTests(db: DB) {
  testDb = db;
}

function db(): DB {
  return testDb ?? getDb();
}

let testFetch: typeof fetch | undefined;

/** Test seam: override the fetch used for Frankfurter. */
export function setFetchForTests(impl: typeof fetch | undefined) {
  testFetch = impl;
}

export async function getExchangeRate() {
  const [row] = await db().select().from(exchangeRates).limit(1);
  return row;
}

export async function setExchangeRateManual(rateBps: number) {
  await db()
    .update(exchangeRates)
    .set({ rateBps, source: "manual", updatedAt: sqlNow() as unknown as string })
    .where(eq(exchangeRates.id, 1));
  return getExchangeRate();
}

/**
 * Fetch the INR-per-USD rate from Frankfurter. On any failure returns the
 * last known rate with source "fallback".
 */
export async function fetchExchangeRate(
  fetchImpl: typeof fetch = testFetch ?? fetch,
): Promise<
  { rateBps: number; source: string; fellBack: boolean; updatedAt: unknown }
> {
  const current = await getExchangeRate();
  try {
    const res = await fetchImpl("https://api.frankfurter.dev/v1/latest?base=USD&symbols=INR", {
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`Frankfurter returned ${res.status}`);
    const body = (await res.json()) as { rates?: { INR?: number } };
    const rate = body.rates?.INR;
    if (typeof rate !== "number" || rate <= 0) throw new Error("No INR rate in response");
    const rateBps = Math.round(rate * 10_000);
    await db()
      .update(exchangeRates)
      .set({ rateBps, source: "frankfurter", updatedAt: sqlNow() as unknown as string })
      .where(eq(exchangeRates.id, 1));
    return { rateBps, source: "frankfurter", fellBack: false, updatedAt: sqlNow() as unknown as string };
  } catch {
    return {
      rateBps: current.rateBps,
      source: "fallback",
      fellBack: true,
      updatedAt: current.updatedAt,
    };
  }
}

function sqlNow(): number {
  return Math.floor(Date.now() / 1000);
}
