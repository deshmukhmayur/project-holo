import { describe, expect, test } from "bun:test";
import {
  amortize,
  calcEmi,
  deflate,
  monthlyRate,
} from "../../src/lib/simulation/engine";

describe("EMI", () => {
  test("scenario 1: 5,000,000 paise at 8.5% over 240 months → EMI ≈ ₹43,391", () => {
    const emi = calcEmi(5_000_000, 850, 240);
    expect(emi).toBe(43391);
  });

  test("scenario 2: zero-rate loan divides exactly", () => {
    expect(calcEmi(1_200_000, 0, 12)).toBe(100_000);
  });

  test("monthlyRate is full precision", () => {
    expect(monthlyRate(1200)).toBeCloseTo(0.01);
  });
});

describe("amortize", () => {
  test("scenario 3: final row zeroes outstanding with balloon principal", () => {
    const rows = amortize(5_000_000, 850, 240);
    expect(rows).toHaveLength(240);
    const last = rows[rows.length - 1];
    expect(last.outstandingMinor).toBe(0);
    expect(last.principalMinor).toBeGreaterThan(0);
    // sum of principal components equals the loan
    const principalSum = rows.reduce((s, r) => s + r.principalMinor, 0);
    expect(principalSum).toBe(5_000_000);
    // no negative balances anywhere
    expect(rows.every((r) => r.outstandingMinor >= 0 && r.principalMinor > 0)).toBe(true);
  });

  test("month 1 interest matches principal × monthly rate (rounded)", () => {
    const rows = amortize(5_000_000, 850, 240);
    expect(rows[0].interestMinor).toBe(Math.round(5_000_000 * (850 / 120_000)));
  });

  test("EMI is constant except the balloon final row", () => {
    const rows = amortize(2_000_000, 900, 60);
    const emis = rows.slice(0, -1).map((r) => r.emiMinor);
    expect(new Set(emis).size).toBe(1);
    expect(rows[rows.length - 1].emiMinor).toBeLessThanOrEqual(emis[0]);
  });

  test("scenario 4: prepayment reduces tenure, keeps EMI, saves interest", () => {
    const baseline = amortize(5_000_000, 850, 240);
    const revised = amortize(5_000_000, 850, 240, [{ amountMinor: 500_000, afterMonth: 12 }]);
    expect(revised.length).toBeLessThan(baseline.length);
    // EMI unchanged (month 1 row identical)
    expect(revised[0].emiMinor).toBe(baseline[0].emiMinor);
    const interestSaved =
      baseline.reduce((s, r) => s + r.interestMinor, 0) -
      revised.reduce((s, r) => s + r.interestMinor, 0);
    expect(interestSaved).toBeGreaterThan(0);
    // still closes exactly
    expect(revised[revised.length - 1].outstandingMinor).toBe(0);
  });

  test("scenario 5: prepayment ≥ outstanding pays off cleanly; later prepayments ignored", () => {
    const rows = amortize(1_000_000, 900, 12, [
      { amountMinor: 1_500_000, afterMonth: 3 },
      { amountMinor: 500_000, afterMonth: 5 },
    ]);
    expect(rows).toHaveLength(3);
    expect(rows[2].outstandingMinor).toBe(0);
    expect(rows.every((r) => r.outstandingMinor >= 0)).toBe(true);
    // principal components still sum to the loan exactly
    const principalSum = rows.reduce((s, r) => s + r.principalMinor, 0);
    expect(principalSum).toBeLessThanOrEqual(1_000_000);
    expect(principalSum).toBeGreaterThanOrEqual(1_000_000);
  });

  test("zero-rate loan amortizes in equal principal chunks", () => {
    const rows = amortize(1_200_000, 0, 12);
    expect(rows).toHaveLength(12);
    expect(rows[0].interestMinor).toBe(0);
    expect(rows[0].principalMinor).toBe(100_000);
    expect(rows[11].outstandingMinor).toBe(0);
  });

  test("scenario 11 (purity): same inputs → identical output", () => {
    const a = amortize(7_777_777, 1050, 180);
    const b = amortize(7_777_777, 1050, 180);
    expect(a).toEqual(b);
  });
});

describe("deflate", () => {
  test("scenario 9: real[m] = nominal[m] / (1 + monthly inflation)^m", () => {
    const monthly = 1 + 800 / 120_000;
    const nominal = [1000, 1000, 2000];
    const real = deflate(nominal, 800); // 8% annual
    expect(real[0]).toBe(1000);
    expect(real[1]).toBeCloseTo(1000 / monthly, 6);
    expect(real[2]).toBeCloseTo(2000 / Math.pow(monthly, 2), 6);
  });

  test("zero inflation leaves the series unchanged", () => {
    expect(deflate([100, 200], 0)).toEqual([100, 200]);
  });
});
