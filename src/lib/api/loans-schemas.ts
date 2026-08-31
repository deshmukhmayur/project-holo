import { z } from "zod";
import { CURRENCIES } from "../../db/schema";

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Expected ISO date (yyyy-mm-dd)");

const minorAmount = z
  .number()
  .int()
  .positive()
  .max(9_000_000_000_000, "Amount exceeds sane bounds");

export const loanCreateSchema = z.object({
  name: z.string().trim().min(1).max(100),
  principalMinor: minorAmount,
  currency: z.enum(CURRENCIES),
  annualRateBps: z.number().int().min(0).max(1_000_000, "Rate out of sane bounds"),
  tenureMonths: z.number().int().positive().max(1200),
  startDate: isoDate,
  paidBy: z.string().trim().min(1).max(100),
});

export const prepaymentCreateSchema = z.object({
  amountMinor: minorAmount,
  // Loan's currency by default; must match.
  currency: z.enum(CURRENCIES).optional(),
  date: isoDate,
});

export type LoanCreate = z.infer<typeof loanCreateSchema>;
export type PrepaymentCreate = z.infer<typeof prepaymentCreateSchema>;
