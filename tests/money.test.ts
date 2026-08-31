import { describe, expect, test } from "bun:test";
import {
  bpsToRatio,
  convertMinor,
  formatBps,
  formatMinor,
  formatRateBps,
  ratioToBps,
  toMajor,
  toMinor,
} from "../src/lib/money";

describe("money", () => {
  test("toMinor rounds to the nearest minor unit", () => {
    expect(toMinor(123.45)).toBe(12345);
    expect(toMinor(0.005)).toBe(1);
    expect(toMinor(123)).toBe(12300);
  });

  test("toMajor inverts toMinor", () => {
    expect(toMajor(toMinor(987.65))).toBeCloseTo(987.65);
  });

  test("bpsToRatio / ratioToBps round-trip", () => {
    expect(bpsToRatio(850)).toBeCloseTo(0.085);
    expect(ratioToBps(0.085)).toBe(850);
  });

  test("convertMinor applies an INR-per-USD rate", () => {
    // 100 USD (10000 cents) at 83.00 INR/USD (830000 bps) = 8300 INR (830000 paise)
    expect(convertMinor(10000, 830000)).toBe(830000);
    // rounds to nearest paise
    expect(convertMinor(1, 830000)).toBe(83);
    expect(convertMinor(1, 833333)).toBe(83);
  });

  test("formatters", () => {
    expect(formatMinor(12345, "INR")).toBe("₹123.45");
    expect(formatMinor(-12345, "USD")).toBe("-$123.45");
    expect(formatBps(850)).toBe("8.50%");
    expect(formatRateBps(830000)).toBe("83.00");
  });
});
