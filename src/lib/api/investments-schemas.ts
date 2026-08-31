import { z } from "zod";
import { CURRENCIES } from "../../db/schema";

export const INVESTMENT_TYPES = [
  "stock", "mutual_fund", "etf", "fixed_deposit", "ppf", "epf", "cash", "rsu", "espp", "other",
] as const;

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Expected ISO date (yyyy-mm-dd)");

export const investmentCreateSchema = z
  .object({
    name: z.string().trim().max(100).nullish(),
    currentValueMinor: z
      .number()
      .int()
      .min(0)
      .max(9_000_000_000_000, "Value exceeds sane bounds"),
    currency: z.enum(CURRENCIES),
    type: z.enum(INVESTMENT_TYPES),
    sipAmountMinor: z
      .number()
      .int()
      .positive()
      .max(9_000_000_000_000)
      .nullish(),
    sipDayOfMonth: z.number().int().min(1).max(28).nullish(),
    expectedReturnBps: z.number().int().min(0).max(10_000_000).nullish(),
    grantPriceMinor: z.number().int().min(0).max(9_000_000_000_000).nullish(),
    shares: z.number().min(0).max(1e15).nullish(),
    startDate: isoDate,
    paidBy: z.string().trim().min(1).max(100),
    notes: z.string().trim().max(2000).nullish(),
  })
  .refine(
    (i) => (i.sipAmountMinor == null) === (i.sipDayOfMonth == null),
    { message: "SIP needs both amount and day of month" },
  );

export const investmentUpdateSchema = investmentCreateSchema;

export type InvestmentCreate = z.infer<typeof investmentCreateSchema>;
