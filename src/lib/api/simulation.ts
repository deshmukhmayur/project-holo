import { z } from "zod";
import { eq } from "drizzle-orm";
import { getDb } from "../../db";
import { investments, loans, prepayments } from "../../db/schema";
import { listLoans } from "./loans";
import { getCurrentRateBps } from "./expenses";
import {
  projectNetWorth,
  type LoanInput,
  type PrepaymentInput,
} from "../simulation/engine";

export const netWorthSimulationSchema = z.object({
  months: z.number().int().min(0).max(1200),
  annualInflationBps: z.number().int().min(0).max(1_000_000).default(800),
  // Simulated future prepayments (not persisted): amount + ISO date.
  simulatedPrepayments: z
    .array(
      z.object({
        loanId: z.number().int().positive(),
        amountMinor: z.number().int().positive(),
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      }),
    )
    .optional()
    .default([]),
});

export type NetWorthSimulationRequest = z.infer<typeof netWorthSimulationSchema>;

export async function runNetWorthSimulation(request: NetWorthSimulationRequest) {
  const investmentRows = await getDb().select().from(investments);
  const loanRows = await listLoans(true);
  const rateBps = await getCurrentRateBps();

  const today = new Date().toISOString().slice(0, 10);
  const monthsBetween = (from: string, to: string) => {
    const [fy, fm] = from.split("-").map(Number);
    const [ty, tm] = to.split("-").map(Number);
    return (ty - fy) * 12 + (tm - fm);
  };

  const loanIndex = new Map(loanRows.map((l, i) => [l.id, i]));

  // Stored prepayments (already recorded): mapped by their dates, past or future.
  const prepaymentInputs: PrepaymentInput[] = [];
  for (const loan of loanRows) {
    for (const p of await getDb()
      .select()
      .from(prepayments)
      .where(eq(prepayments.loanId, loan.id))) {
      const idx = loanIndex.get(loan.id)!;
      prepaymentInputs.push({
        loanId: idx,
        amountMinor: p.amountMinor,
        monthOffset: monthsBetween(today, p.date),
      });
    }
  }

  // Simulated future prepayments (not persisted).
  for (const p of request.simulatedPrepayments) {
    const idx = loanIndex.get(p.loanId);
    if (idx === undefined) continue;
    prepaymentInputs.push({
      loanId: idx,
      amountMinor: p.amountMinor,
      monthOffset: Math.max(0, monthsBetween(today, p.date)),
    });
  }

  return projectNetWorth({
    investments: investmentRows.map((inv) => ({
      currentValueMinor: inv.currentValueMinor,
      currency: inv.currency,
      sipAmountMinor: inv.sipAmountMinor,
      sipDayOfMonth: inv.sipDayOfMonth,
      expectedReturnBps: inv.expectedReturnBps,
    })),
    loans: loanRows.map((l) => ({
      principalMinor: l.principalMinor,
      annualRateBps: l.annualRateBps,
      tenureMonths: l.tenureMonths,
      monthsElapsed: Math.max(0, monthsBetween(l.startDate, today)),
    })),
    prepayments: prepaymentInputs,
    months: request.months,
    annualInflationBps: request.annualInflationBps,
    usdToInrRateBps: rateBps,
  });
}
