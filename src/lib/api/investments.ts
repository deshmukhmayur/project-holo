import { asc, eq } from "drizzle-orm";
import { getDb } from "../../db";
import { investments, type Investment } from "../../db/schema";
import type { InvestmentCreate } from "./investments-schemas";

function db() {
  return getDb();
}

export async function listInvestments(): Promise<Investment[]> {
  return db().select().from(investments).orderBy(asc(investments.id));
}

export async function getInvestment(id: number): Promise<Investment | undefined> {
  const [row] = await db().select().from(investments).where(eq(investments.id, id));
  return row;
}

function toRow(input: InvestmentCreate) {
  return {
    name: input.name ?? null,
    currentValueMinor: input.currentValueMinor,
    currency: input.currency as Investment["currency"],
    type: input.type,
    sipAmountMinor: input.sipAmountMinor ?? null,
    sipDayOfMonth: input.sipDayOfMonth ?? null,
    expectedReturnBps: input.expectedReturnBps ?? null,
    grantPriceMinor: input.grantPriceMinor ?? null,
    shares: input.shares ?? null,
    startDate: input.startDate,
    paidBy: input.paidBy,
    notes: input.notes ?? null,
  };
}

export async function createInvestment(input: InvestmentCreate): Promise<Investment> {
  const [row] = await db().insert(investments).values(toRow(input)).returning();
  return row;
}

export async function updateInvestment(
  id: number,
  input: InvestmentCreate,
): Promise<Investment | undefined> {
  const [row] = await db()
    .update(investments)
    .set(toRow(input))
    .where(eq(investments.id, id))
    .returning();
  return row;
}

export async function deleteInvestment(id: number): Promise<boolean> {
  const rows = await db().delete(investments).where(eq(investments.id, id)).returning();
  return rows.length > 0;
}
