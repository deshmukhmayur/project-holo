import { describe, expect, test } from "bun:test";
import {
  bpsToRatio,
  convertMinor,
  formatBps,
  formatCompactMinor,
  formatMinor,
  formatWholeMinor,
  groupIndian,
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

describe("indian formatting", () => {
  test("groupIndian uses the 2-2-3 Indian comma style", () => {
    expect(groupIndian(1000)).toBe("1,000");
    expect(groupIndian(100000)).toBe("1,00,000");
    expect(groupIndian(10000000)).toBe("1,00,00,000");
    expect(groupIndian(123)).toBe("123");
    expect(groupIndian(-100000)).toBe("1,00,000"); // magnitude only; sign handled by callers
  });

  test("formatMinor groups Indian-style with decimals", () => {
    expect(formatMinor(10000000, "INR")).toBe("₹1,00,000.00");
    expect(formatMinor(100, "INR")).toBe("₹1.00");
  });

  test("formatCompactMinor abbreviates k/L/Cr", () => {
    expect(formatCompactMinor(100_000)).toBe("₹1k");
    expect(formatCompactMinor(10000000)).toBe("₹1L");
    expect(formatCompactMinor(1000000000)).toBe("₹1Cr");
    expect(formatCompactMinor(1500000)).toBe("₹15k");
    expect(formatCompactMinor(-10000000)).toBe("-₹1L");
    expect(formatCompactMinor(99900)).toBe("₹999");
  });

  test("formatWholeMinor shows full Indian-grouped rupees", () => {
    expect(formatWholeMinor(10000000)).toBe("₹1,00,000");
    expect(formatWholeMinor(741970352)).toBe("₹74,19,704");
  });
});

test("formatWholeMinor keeps the sign", () => {
  expect(formatWholeMinor(-4442025550)).toBe("-₹4,44,20,255");
  expect(formatWholeMinor(741970352)).toBe("₹74,19,704");
});
