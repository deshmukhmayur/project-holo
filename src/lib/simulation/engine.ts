import { convertMinor } from "../money";
// Pure simulation engine. Money in integer minor units, rates in basis points,
// time in whole months. Month 0 = today. No DB, no clock, no side effects.

export type AmortRow = {
  month: number; // 1-based
  emiMinor: number; // total paid this month
  interestMinor: number;
  principalMinor: number; // principal component
  outstandingMinor: number; // after this month's payment
};

export type PrepaymentPoint = {
  amountMinor: number;
  afterMonth: number; // applied after this month's EMI; 0 = before the first EMI
};

/** annualRateBps / 120000 (full precision float) */
export function monthlyRate(annualRateBps: number): number {
  return annualRateBps / 120_000;
}

/** P·r·(1+r)^n / ((1+r)^n − 1), rounded to nearest minor unit. r = 0 → P/n. */
export function calcEmi(
  principalMinor: number,
  annualRateBps: number,
  tenureMonths: number,
): number {
  if (tenureMonths <= 0) throw new RangeError("tenureMonths must be positive");
  if (principalMinor <= 0) throw new RangeError("principalMinor must be positive");
  const r = monthlyRate(annualRateBps);
  if (r === 0) return Math.round(principalMinor / tenureMonths);
  const pow = Math.pow(1 + r, tenureMonths);
  return Math.round((principalMinor * r * pow) / (pow - 1));
}

/**
 * Standard amortization schedule: constant EMI, per-row rounding to integer
 * minor units, balloon final payment that zeroes the outstanding exactly.
 * EMIs fall due after each month ends, so row 1 is paid one month after the start.
 * Empty when a prepayment before the first EMI clears the whole principal.
 */
export function amortize(
  principalMinor: number,
  annualRateBps: number,
  tenureMonths: number,
  prepayments: PrepaymentPoint[] = [],
): AmortRow[] {
  if (tenureMonths <= 0) throw new RangeError("tenureMonths must be positive");
  if (principalMinor <= 0) throw new RangeError("principalMinor must be positive");
  const r = monthlyRate(annualRateBps);
  const emi = calcEmi(principalMinor, annualRateBps, tenureMonths);
  const byMonth = new Map<number, number>();
  for (const p of prepayments) byMonth.set(p.afterMonth, (byMonth.get(p.afterMonth) ?? 0) + p.amountMinor);

  const rows: AmortRow[] = [];
  let outstanding = Math.max(0, principalMinor - (byMonth.get(0) ?? 0));
  let month = 0;

  while (outstanding > 0) {
    month += 1;
    const interest = Math.round(outstanding * r);
    // EMI's principal component; clamp so a regular EMI never overshoots the balance
    const emiPrincipal = Math.min(emi - interest, outstanding);
    outstanding -= emiPrincipal;
    // Prepayment applied after the EMI, clamped at payoff; later prepayments never run
    const prepayApplied = Math.min(byMonth.get(month) ?? 0, outstanding);
    outstanding -= prepayApplied;
    if (outstanding < 0) outstanding = 0;

    rows.push({
      month,
      emiMinor: interest + emiPrincipal + prepayApplied,
      interestMinor: interest,
      principalMinor: emiPrincipal + prepayApplied,
      outstandingMinor: outstanding,
    });

    if (month > 12 * 100) throw new RangeError("amortization did not converge");
  }

  // Per-row rounding can leave a tiny shortfall row; fold it into the tenure's
  // final month as the balloon payment.
  while (rows.length > tenureMonths) {
    const tail = rows.pop()!;
    const prev = rows[rows.length - 1];
    prev.emiMinor += tail.emiMinor;
    prev.interestMinor += tail.interestMinor;
    prev.principalMinor += tail.principalMinor;
    prev.outstandingMinor = 0;
  }

  return rows;
}

/** Balance once `emisPaid` EMIs are paid, i.e. just before the next one; 0 when none remain. */
export function outstandingAfter(schedule: AmortRow[], emisPaid: number): number {
  const next = schedule[emisPaid];
  return next ? next.outstandingMinor + next.principalMinor : 0;
}

/** real[m] = nominal[m] / (1 + annualInflationBps/120000)^m */
export function deflate(nominal: number[], annualInflationBps: number): number[] {
  const r = monthlyRate(annualInflationBps);
  return nominal.map((v, m) => (m === 0 ? v : v / Math.pow(1 + r, m)));
}

export type InvestmentInput = {
  currentValueMinor: number;
  currency?: "INR" | "USD";
  sipAmountMinor?: number | null;
  sipDayOfMonth?: number | null;
  expectedReturnBps?: number | null;
};

export type LoanInput = {
  principalMinor: number;
  annualRateBps: number;
  tenureMonths: number;
  emiMinor?: number;
  monthsElapsed: number;
};

export type PrepaymentInput = {
  loanId: number;
  amountMinor: number;
  /** 0-based month index relative to the projection start (month 0 = today). */
  monthOffset: number;
};

/**
 * SIP future value. Contributes the SIP then grows: V[m] = (V[m-1] + sip) · (1+r).
 * First contribution lands in month sipStartMonth (>= 1); month 0 = today's corpus.
 * real[] is the whole series deflated at annualInflationBps.
 */
export function projectSip(params: {
  currentValueMinor: number;
  sipAmountMinor: number | null;
  sipStartMonth: number;
  expectedReturnBps: number;
  months: number;
  annualInflationBps: number;
}): { nominal: number[]; real: number[] } {
  const r = monthlyRate(params.expectedReturnBps);
  const nominal: number[] = [params.currentValueMinor];
  let v = params.currentValueMinor;
  for (let m = 1; m <= params.months; m++) {
    const sip = m >= Math.max(1, params.sipStartMonth) ? (params.sipAmountMinor ?? 0) : 0;
    v = (v + sip) * (1 + r);
    nominal.push(v);
  }
  return { nominal, real: deflate(nominal, params.annualInflationBps) };
}

/**
 * Net worth projection. Loans and investments evolve independently (no budget
 * coupling). USD positions convert once at month 0. Nominal index 0 = today;
 * real[] deflates the whole (assets − liabilities) series.
 */
export function projectNetWorth(params: {
  investments: InvestmentInput[];
  loans: LoanInput[];
  prepayments: PrepaymentInput[];
  months: number;
  annualInflationBps: number;
  usdToInrRateBps: number;
}): {
  nominal: number[];
  real: number[];
  assets: number[];
  liabilities: number[];
  loansOutstanding: number[][]; // per loan, outstanding per month index 0..months
} {
  const { months, annualInflationBps, usdToInrRateBps } = params;

  // Investments: convert USD once at month 0, then grow with SIP.
  const assets: number[] = new Array(months + 1).fill(0);
  for (const inv of params.investments) {
    const start =
      inv.currency === "USD"
        ? convertMinor(inv.currentValueMinor, usdToInrRateBps)
        : inv.currentValueMinor;
    const r = monthlyRate(inv.expectedReturnBps ?? 0); // cash (null) grows at 0%
    let v = start;
    assets[0] += v;
    for (let m = 1; m <= months; m++) {
      v = (v + (inv.sipAmountMinor ?? 0)) * (1 + r);
      assets[m] += v;
    }
  }

  // Loans: full schedule per loan; one EMI is paid per elapsed month.
  const liabilities: number[] = new Array(months + 1).fill(0);
  const loansOutstanding: number[][] = [];
  for (let li = 0; li < params.loans.length; li++) {
    const loan = params.loans[li];
    const extra = params.prepayments
      .filter((p) => p.loanId === li)
      .map((p) => ({
        amountMinor: p.amountMinor,
        afterMonth: Math.max(0, loan.monthsElapsed + p.monthOffset),
      }));
    let schedule: AmortRow[];
    try {
      schedule = amortize(loan.principalMinor, loan.annualRateBps, loan.tenureMonths, extra);
    } catch (e) {
      if (e instanceof RangeError) continue; // invalid loan params: skip
      throw e;
    }
    const outstanding: number[] = [];
    for (let m = 0; m <= months; m++) {
      const value = outstandingAfter(schedule, loan.monthsElapsed + m);
      outstanding.push(value);
      liabilities[m] += value;
    }
    loansOutstanding.push(outstanding);
  }

  const nominal: number[] = [];
  for (let m = 0; m <= months; m++) nominal.push(assets[m] - liabilities[m]);

  return { nominal, real: deflate(nominal, annualInflationBps), assets, liabilities, loansOutstanding };
}
