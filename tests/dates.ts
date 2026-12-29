/**
 * ISO date on the 1st of the month `offset` months from the current one
 * (negative = past). Uses UTC, like the app, so month gaps to "today" are the
 * same whenever the tests run.
 */
export function monthsFromNow(offset: number): string {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + offset, 1))
    .toISOString()
    .slice(0, 10);
}
