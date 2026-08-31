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
  afterMonth: number; // applied after this month's EMI; 1-based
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
  let outstanding = principalMinor;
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

/** real[m] = nominal[m] / (1 + annualInflationBps/120000)^m */
export function deflate(nominal: number[], annualInflationBps: number): number[] {
  const r = monthlyRate(annualInflationBps);
  return nominal.map((v, m) => (m === 0 ? v : v / Math.pow(1 + r, m)));
}
