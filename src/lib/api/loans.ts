import { and, asc, eq, sql } from "drizzle-orm";
import { getDb } from "../../db";
import { loans, prepayments, type Loan } from "../../db/schema";
import { amortize, calcEmi, type AmortRow } from "../simulation/engine";
import type { LoanCreate } from "./loans-schemas";
function db() {
  return getDb();
}

export type Prepayment = typeof prepayments.$inferSelect;

export type LoanDetail = {
  loan: Loan;
  emiMinor: number;
  /** Remaining schedule from today (month = monthsElapsed + 1). */
  schedule: AmortRow[];
  outstandingMinor: number;
  paidOff: boolean;
  totalInterestMinor: number;
  interestSavedMinor: number;
  prepayments: Prepayment[];
};

function monthsBetween(from: string, to: string): number {
  const [fy, fm] = from.split("-").map(Number);
  const [ty, tm] = to.split("-").map(Number);
  return (ty - fy) * 12 + (tm - fm);
}

function prepaymentPoints(loan: Loan, rows: Prepayment[]) {
  return rows
    .slice()
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.id - b.id))
    .map((p) => ({
      amountMinor: p.amountMinor,
      afterMonth: Math.max(1, monthsBetween(loan.startDate, p.date)),
    }));
}

function buildDetail(
  loan: Loan,
  rows: Prepayment[],
): LoanDetail {
  const points = prepaymentPoints(loan, rows);
  const full = amortize(loan.principalMinor, loan.annualRateBps, loan.tenureMonths, points);
  const emiMinor = calcEmi(loan.principalMinor, loan.annualRateBps, loan.tenureMonths);
  const baseline = amortize(loan.principalMinor, loan.annualRateBps, loan.tenureMonths);
  const totalInterestMinor = full.reduce((s, r) => s + r.interestMinor, 0);
  const baselineInterest = baseline.reduce((s, r) => s + r.interestMinor, 0);
  const monthsElapsed = Math.max(0, monthsBetween(loan.startDate, isoToday()));
  const done = monthsElapsed >= full.length;
  const outstandingMinor = done ? 0 : full[monthsElapsed].outstandingMinor;
  const schedule = done ? [] : full.slice(monthsElapsed);
  return {
    loan,
    emiMinor,
    schedule,
    outstandingMinor,
    paidOff: outstandingMinor === 0,
    totalInterestMinor,
    interestSavedMinor: baselineInterest - totalInterestMinor,
    prepayments: rows,
  };
}

function isoToday(): string {
  return new Date().toISOString().slice(0, 10);
}

export async function listLoans(
  includePaidOff = false,
): Promise<(Loan & { emiMinor: number; outstandingMinor: number; paidOff: boolean })[]> {
  const loanRows = await db().select().from(loans).orderBy(asc(loans.id));
  const result = [];
  for (const loan of loanRows) {
    const rows = await db()
      .select()
      .from(prepayments)
      .where(eq(prepayments.loanId, loan.id))
      .orderBy(asc(prepayments.date), asc(prepayments.id));
    const detail = buildDetail(loan, rows);
    if (detail.paidOff && !includePaidOff) continue;
    result.push({
      ...loan,
      emiMinor: detail.emiMinor,
      outstandingMinor: detail.outstandingMinor,
      paidOff: detail.paidOff,
    });
  }
  return result;
}

export async function getLoanDetail(id: number): Promise<LoanDetail | undefined> {
  const [loan] = await db().select().from(loans).where(eq(loans.id, id));
  if (!loan) return undefined;
  const rows = await db()
    .select()
    .from(prepayments)
    .where(eq(prepayments.loanId, id))
    .orderBy(asc(prepayments.date), asc(prepayments.id));
  return buildDetail(loan, rows);
}

export async function createLoan(input: LoanCreate): Promise<Loan> {
  const [row] = await db()
    .insert(loans)
    .values({ ...input, currency: input.currency as Loan["currency"] })
    .returning();
  return row;
}

export async function updateLoan(
  id: number,
  input: LoanCreate,
): Promise<Loan | undefined> {
  const [row] = await db()
    .update(loans)
    .set({
      ...input,
      currency: input.currency as Loan["currency"],
      updatedAt: sql`(unixepoch())` as unknown as string,
    })
    .where(eq(loans.id, id))
    .returning();
  return row;
}

export async function deleteLoan(id: number): Promise<boolean> {
  const rows = await db().delete(loans).where(eq(loans.id, id)).returning();
  return rows.length > 0;
}

export async function addPrepayment(
  loanId: number,
  input: { amountMinor: number; currency?: string; date: string },
): Promise<Prepayment | { error: string }> {
  const [loan] = await db().select().from(loans).where(eq(loans.id, loanId));
  if (!loan) return { error: "not found" };
  if (input.currency && input.currency !== loan.currency) return { error: "currency mismatch" };
  if (input.date < loan.startDate) return { error: "prepayment before loan start" };
  const [row] = await db()
    .insert(prepayments)
    .values({ loanId, amountMinor: input.amountMinor, currency: loan.currency as Loan["currency"], date: input.date })
    .returning();
  return row;
}

export async function deletePrepayment(
  loanId: number,
  prepaymentId: number,
): Promise<boolean> {
  const rows = await db()
    .delete(prepayments)
    .where(and(eq(prepayments.id, prepaymentId), eq(prepayments.loanId, loanId)))
    .returning();
  return rows.length > 0;
}
