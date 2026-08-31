import { z } from "zod";
import { CURRENCIES, EXPENSE_CATEGORIES } from "../../db/schema";

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Expected ISO date (yyyy-mm-dd)");

const minorAmount = z
  .number()
  .int()
  .positive()
  .max(9_000_000_000_000, "Amount exceeds sane bounds");

const rateBps = z
  .number()
  .int()
  .positive()
  .max(10_000_000, "Rate out of sane bounds"); // 1000 INR/USD

export const expenseCreateSchema = z
  .object({
    amountMinor: minorAmount,
    currency: z.enum(CURRENCIES),
    category: z.enum(EXPENSE_CATEGORIES),
    paidBy: z.string().trim().min(1).max(100),
    date: isoDate,
    description: z.string().trim().max(500).nullish(),
    // required for USD; rejected/ignored for INR
    capturedRate: rateBps.nullish(),
  })
  .refine(
    (e) => e.currency === "USD" || (e.capturedRate == null),
    { message: "capturedRate applies only to USD expenses" },
  );

export const expenseUpdateSchema = expenseCreateSchema;

export const expenseFilterSchema = z
  .object({
    month: z.string().regex(/^\d{4}-\d{2}$/, "Expected YYYY-MM"),
    from: isoDate,
    to: isoDate,
    category: z.enum(EXPENSE_CATEGORIES),
    paidBy: z.string().trim().min(1),
  })
  .partial()
  .refine(
    (f) => !(f.from && f.to && f.from > f.to),
    { message: "from must be on or before to" },
  );

export const exchangeRateSetSchema = z
  .object({
    rateBps,
  })
  .partial();

export type ExpenseCreate = z.infer<typeof expenseCreateSchema>;
export type ExpenseFilter = z.infer<typeof expenseFilterSchema>;
