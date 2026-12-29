import { describe, expect, test } from "bun:test";
import {
  amortize,
  deflate,
  projectNetWorth,
  projectSip,
} from "../../src/lib/simulation/engine";

describe("projectSip", () => {
  test("scenario 6: 0 corpus, ₹10,000/mo SIP, 12% annual, 10y → ≈ ₹23.2L nominal (annuity-due)", () => {
    const { nominal } = projectSip({
      currentValueMinor: 0,
      sipAmountMinor: 1_000_000, // ₹10,000
      sipStartMonth: 1,
      expectedReturnBps: 1200,
      months: 120,
      annualInflationBps: 0,
    });
    expect(nominal[120] / 10_000_000).toBeGreaterThan(23.0);
    expect(nominal[120] / 10_000_000).toBeLessThan(23.5);
  });

  test("scenario 7: real[120] = nominal[120] / (1 + 0.08/12)^120", () => {
    const { nominal, real } = projectSip({
      currentValueMinor: 0,
      sipAmountMinor: 1_000_000,
      sipStartMonth: 1,
      expectedReturnBps: 1200,
      months: 120,
      annualInflationBps: 800,
    });
    expect(real[120]).toBeCloseTo(nominal[120] / Math.pow(1 + 800 / 120_000, 120), 4);
  });

  test("existing corpus grows and SIP contributes from sipStartMonth", () => {
    const { nominal } = projectSip({
      currentValueMinor: 1_000_000,
      sipAmountMinor: 100_000,
      sipStartMonth: 3,
      expectedReturnBps: 0,
      months: 3,
      annualInflationBps: 0,
    });
    // zero rate: V[1] = corpus, V[2] = corpus, V[3] = corpus + sip
    expect(nominal[1]).toBe(1_000_000);
    expect(nominal[2]).toBe(1_000_000);
    expect(nominal[3]).toBe(1_100_000);
  });
});

describe("projectNetWorth", () => {
  const loan = {
    principalMinor: 5_000_000,
    annualRateBps: 850,
    tenureMonths: 240,
    monthsElapsed: 0,
  };

  test("scenario 8: independent tracks — nw[m] = inv[m] − loan_outstanding[m]", () => {
    const result = projectNetWorth({
      investments: [
        { currentValueMinor: 10_000_000, sipAmountMinor: 500_000, expectedReturnBps: 1200 },
      ],
      loans: [loan],
      prepayments: [],
      months: 60,
      annualInflationBps: 0,
      usdToInrRateBps: 830_000,
    });
    expect(result.nominal).toHaveLength(61);
    for (let m = 0; m <= 60; m++) {
      expect(result.nominal[m]).toBeCloseTo(result.assets[m] - result.liabilities[m], 6);
    }
    // loan declines monotonically, investments grow
    expect(result.liabilities[60]).toBeLessThan(result.liabilities[0]);
    expect(result.assets[60]).toBeGreaterThan(result.assets[0]);
  });

  test("scenario 10: USD investment converts once at month 0, then grows in INR", () => {
    const result = projectNetWorth({
      investments: [
        { currentValueMinor: 1_000_000, currency: "USD", expectedReturnBps: 0 }, // $10,000
      ],
      loans: [],
      prepayments: [],
      months: 12,
      annualInflationBps: 0,
      usdToInrRateBps: 845_000, // 84.50 INR/USD
    });
    expect(result.assets[0]).toBe(84_500_000); // ₹8,45,000 at month 0
    expect(result.assets[12]).toBe(84_500_000); // 0% growth
  });

  test("cash (null expected return) stays counted and grows at 0%", () => {
    const result = projectNetWorth({
      investments: [{ currentValueMinor: 5_000_000, expectedReturnBps: null }],
      loans: [],
      prepayments: [],
      months: 120,
      annualInflationBps: 0,
      usdToInrRateBps: 830_000,
    });
    expect(result.assets[120]).toBe(5_000_000);
  });

  test("scenario 9: real series deflates the whole nominal series", () => {
    const result = projectNetWorth({
      investments: [{ currentValueMinor: 10_000_000, expectedReturnBps: 1200 }],
      loans: [loan],
      prepayments: [],
      months: 240,
      annualInflationBps: 800,
      usdToInrRateBps: 830_000,
    });
    const expected = deflate(result.nominal, 800);
    expect(result.real).toHaveLength(expected.length);
    for (let m = 0; m <= 240; m++) {
      expect(result.real[m]).toBeCloseTo(expected[m], 4);
    }
    // real ends far below nominal at 8% inflation over 20y
    expect(result.real[240]).toBeLessThan(result.nominal[240] / 3);
  });

  test("months = 0 returns a single-point series equal to today's snapshot", () => {
    const result = projectNetWorth({
      investments: [{ currentValueMinor: 1_000_000, expectedReturnBps: 0 }],
      loans: [{ ...loan, monthsElapsed: 12 }],
      prepayments: [],
      months: 0,
      annualInflationBps: 800,
      usdToInrRateBps: 830_000,
    });
    expect(result.nominal).toHaveLength(1);
    expect(result.nominal[0]).toBe(1_000_000 - result.liabilities[0]);
  });

  test("month m of a loan reflects exactly monthsElapsed + m EMIs and prepayments to date", () => {
    const elapsed = 7;
    const result = projectNetWorth({
      investments: [],
      loans: [{ ...loan, monthsElapsed: elapsed }],
      prepayments: [
        { loanId: 0, amountMinor: 100_000, monthOffset: -2 },
        { loanId: 0, amountMinor: 200_000, monthOffset: 3 },
      ],
      months: 12,
      annualInflationBps: 0,
      usdToInrRateBps: 830_000,
    });
    const rows = amortize(loan.principalMinor, loan.annualRateBps, loan.tenureMonths, [
      { amountMinor: 100_000, afterMonth: 5 },
      { amountMinor: 200_000, afterMonth: 10 },
    ]);
    expect(result.liabilities).toEqual(
      Array.from({ length: 13 }, (_, m) => rows[elapsed + m - 1].outstandingMinor),
    );
  });

  test("fully elapsed loans contribute 0", () => {
    const result = projectNetWorth({
      investments: [],
      loans: [{ ...loan, tenureMonths: 12, monthsElapsed: 60 }],
      prepayments: [],
      months: 12,
      annualInflationBps: 0,
      usdToInrRateBps: 830_000,
    });
    expect(result.liabilities.every((v) => v === 0)).toBe(true);
  });

  test("simulated prepayment shortens the loan trajectory", () => {
    const base = projectNetWorth({
      investments: [],
      loans: [loan],
      prepayments: [],
      months: 240,
      annualInflationBps: 0,
      usdToInrRateBps: 830_000,
    });
    const prepaid = projectNetWorth({
      investments: [],
      loans: [loan],
      prepayments: [{ loanId: 0, amountMinor: 500_000, monthOffset: 12 }],
      months: 240,
      annualInflationBps: 0,
      usdToInrRateBps: 830_000,
    });
    expect(prepaid.liabilities[120]).toBeLessThan(base.liabilities[120]);
    expect(prepaid.nominal[120]).toBeGreaterThan(base.nominal[120]);
    // no negative balances even with an oversized prepayment
    const huge = projectNetWorth({
      investments: [],
      loans: [loan],
      prepayments: [{ loanId: 0, amountMinor: 900_000_000, monthOffset: 6 }],
      months: 240,
      annualInflationBps: 0,
      usdToInrRateBps: 830_000,
    });
    expect(huge.liabilities.every((v) => v >= 0)).toBe(true);
  });

  test("scenario 11 (purity): identical inputs → identical series", () => {
    const args = {
      investments: [{ currentValueMinor: 7_777_777, sipAmountMinor: 111_111, expectedReturnBps: 1150 }],
      loans: [loan],
      prepayments: [],
      months: 180,
      annualInflationBps: 800,
      usdToInrRateBps: 830_000,
    };
    expect(projectNetWorth(args)).toEqual(projectNetWorth(args));
  });
});
