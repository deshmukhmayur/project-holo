// Shared money util (ADR 0004): all money is integer minor units (paise/cents),
// all rates are integer basis points. No float money crosses this module's output.

export const MINOR_UNITS: Record<string, number> = { INR: 100, USD: 100 };
export const BPS_PER_UNIT = 10_000;
export const DEFAULT_INFLATION_BPS = 800;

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
  const negative = minor < 0;
  const whole = Math.floor(Math.abs(minor) / 100);
  const frac = Math.abs(minor) % 100;
  return `${negative ? "-" : ""}${symbol}${groupIndian(whole)}.${String(frac).padStart(2, "0")}`;
}

/** Indian standard grouping: 10000000 → "1,00,00,000" */
export function groupIndian(whole: number): string {
  const digits = String(Math.abs(Math.trunc(whole)));
  if (digits.length <= 3) return digits;
  const [last3, rest] = [digits.slice(-3), digits.slice(0, -3)];
  return `${rest.replace(/\B(?=(\d{2})+(?!\d))/g, ",")},${last3}`;
}

/** Compact display for chart axes: 1000 → "1k", 100000 → "1L", 10000000 → "1Cr" */
export function formatCompactMinor(minor: number): string {
  const rupees = minor / 100;
  const sign = rupees < 0 ? "-" : "";
  const abs = Math.abs(rupees);
  if (abs >= 1e7) return `${sign}₹${trimNum(abs / 1e7)}Cr`;
  if (abs >= 1e5) return `${sign}₹${trimNum(abs / 1e5)}L`;
  if (abs >= 1e3) return `${sign}₹${trimNum(abs / 1e3)}k`;
  return `${sign}₹${trimNum(abs)}`;
}

function trimNum(n: number): string {
  // up to 2 decimals, trailing zeros trimmed
  return String(Math.round(n * 100) / 100);
}

/** Full rupee value with Indian grouping, no decimals — for chart legends/tooltips. */
export function formatWholeMinor(minor: number): string {
  return `${minor < 0 ? "-₹" : "₹"}${groupIndian(Math.abs(Math.round(minor / 100)))}`;
}

/** Format a basis-point rate for display: 850 → "8.50%" */
export function formatBps(bps: number): string {
  return `${(bps / 100).toFixed(2)}%`;
}

/** Format rateBps (INR per USD) for display: 830000 → "83.00" */
export function formatRateBps(rateBps: number): string {
  return (rateBps / BPS_PER_UNIT).toFixed(2);
}
