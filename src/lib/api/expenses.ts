import { and, desc, eq, gte, lte, sql } from "drizzle-orm";
import { getDb } from "../../db";
import type { DB } from "../../db";
import {
  exchangeRates,
  expenses,
  type Expense,
  type NewExpense,
} from "../../db/schema";
import { convertMinor } from "../money";
import type { ExpenseFilter } from "./schemas";

let testDb: DB | undefined;

/** Test seam: use an in-memory database instead of the file-backed one. */
export function setDbForTests(db: DB) {
  testDb = db;
}

function db(): DB {
  return testDb ?? getDb();
}

export async function getCurrentRateBps(): Promise<number> {
  const [row] = await db().select().from(exchangeRates).limit(1);
  return row.rateBps;
}

export function filterToWhere(filter: ExpenseFilter) {
  const conditions = [];
  if (filter.month) {
    conditions.push(gte(expenses.date, `${filter.month}-01`));
    conditions.push(lte(expenses.date, endOfMonth(filter.month)));
  }
  if (filter.from) conditions.push(gte(expenses.date, filter.from));
  if (filter.to) conditions.push(lte(expenses.date, filter.to));
  if (filter.category) conditions.push(eq(expenses.category, filter.category));
  if (filter.paidBy) conditions.push(eq(expenses.paidBy, filter.paidBy));
  return conditions.length ? and(...conditions) : undefined;
}

function endOfMonth(month: string): string {
  const [y, m] = month.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return `${month}-${String(last).padStart(2, "0")}`;
}

export async function listExpenses(filter: ExpenseFilter = {}): Promise<Expense[]> {
  return db()
    .select()
    .from(expenses)
    .where(filterToWhere(filter))
    .orderBy(desc(expenses.date), desc(expenses.id));
}

export async function getExpense(id: number): Promise<Expense | undefined> {
  const [row] = await db().select().from(expenses).where(eq(expenses.id, id));
  return row;
}

export async function createExpense(input: {
  amountMinor: number;
  currency: "INR" | "USD";
  category: string;
  paidBy: string;
  date: string;
  description?: string | null;
  capturedRate?: number | null;
}): Promise<Expense> {
  let capturedRate: number | undefined;
  let amountInrMinor: number | undefined;

  if (input.currency === "USD") {
    capturedRate = input.capturedRate ?? (await getCurrentRateBps());
    amountInrMinor = convertMinor(input.amountMinor, capturedRate);
  }

  const value: NewExpense = {
    amountMinor: input.amountMinor,
    currency: input.currency,
    category: input.category as Expense["category"],
    paidBy: input.paidBy,
    date: input.date,
    description: input.description ?? null,
    capturedRate: capturedRate ?? null,
    amountInrMinor: amountInrMinor ?? null,
  };
  const [row] = await db().insert(expenses).values(value).returning();
  return row;
}

export async function updateExpense(
  id: number,
  input: {
    amountMinor: number;
    currency: "INR" | "USD";
    category: string;
    paidBy: string;
    date: string;
    description?: string | null;
    capturedRate?: number | null;
  },
): Promise<Expense | undefined> {
  let capturedRate: number | null = null;
  let amountInrMinor: number | null = null;

  if (input.currency === "USD") {
    capturedRate = input.capturedRate ?? (await getCurrentRateBps());
    amountInrMinor = convertMinor(input.amountMinor, capturedRate);
  }

  const [row] = await db()
    .update(expenses)
    .set({
      amountMinor: input.amountMinor,
      currency: input.currency,
      category: input.category as Expense["category"],
      paidBy: input.paidBy,
      date: input.date,
      description: input.description ?? null,
      capturedRate,
      amountInrMinor,
      updatedAt: sql`(unixepoch())` as unknown as string,
    })
    .where(eq(expenses.id, id))
    .returning();
  return row;
}

export async function deleteExpense(id: number): Promise<boolean> {
  const rows = await db().delete(expenses).where(eq(expenses.id, id)).returning();
  return rows.length > 0;
}

export async function listContributors(): Promise<string[]> {
  const rows = await db()
    .selectDistinct({ paidBy: expenses.paidBy })
    .from(expenses)
    .orderBy(expenses.paidBy);
  return rows.map((r) => r.paidBy);
}
