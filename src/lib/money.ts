// Shared money util (ADR 0004): all money is integer minor units (paise/cents),
// all rates are integer basis points. No float money crosses this module's output.

export const MINOR_UNITS: Record<string, number> = { INR: 100, USD: 100 };
export const BPS_PER_UNIT = 10_000;

/** Ratio from basis points: 850 → 0.085 */
export const bpsToRatio = (bps: number) => bps / BPS_PER_UNIT;

/** Basis points from a ratio: 0.085 → 850 */
export const ratioToBps = (ratio: number) => Math.round(ratio * BPS_PER_UNIT);

/** Convert a minor-unit amount between currencies at rateBps (INR per USD). */
export function convertMinor(
  amountMinor: number,
  rateBps: number,
): number {
  return Math.round((amountMinor * rateBps) / BPS_PER_UNIT);
}

/** "123.45" or 123.45 (INR) → 12345 paise. Floats only live at the UI boundary. */
export function toMinor(major: number): number {
  return Math.round(major * 100);
}

/** 12345 paise → 123.45 (float, display only). */
export function toMajor(minor: number): number {
  return minor / 100;
}

export function formatMinor(minor: number, currency = "INR"): string {
  const symbol = currency === "INR" ? "₹" : "$";
  const major = toMajor(minor);
  const formatted = Math.abs(major).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${major < 0 ? "-" : ""}${symbol}${formatted}`;
}

/** Format a basis-point rate for display: 850 → "8.50%" */
export function formatBps(bps: number): string {
  return `${(bps / 100).toFixed(2)}%`;
}

/** Format rateBps (INR per USD) for display: 830000 → "83.00" */
export function formatRateBps(rateBps: number): string {
  return (rateBps / BPS_PER_UNIT).toFixed(2);
}
