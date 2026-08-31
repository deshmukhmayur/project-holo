// PROTOTYPE — throwaway schema draft for reaction, not production.
// Answers ticket: .scratch/holo-v1/issues/02-design-drizzle-schema.md
//
// Design calls made here (push back on any):
// - Amounts: INTEGER paise/cents. SQLite reals are lossy for money; ints are exact.
// - Interest rates & expected returns: INTEGER basis points (8.5% → 850). Exact, no float.
// - Category: text column + TS-side enum (Drizzle check via `$type`), not a lookup table.
//   Vocabulary is fixed per glossary; a table adds a join for zero benefit.
// - Hard delete. Household tool, no audit need; soft-delete complicates every query.
// - updated_at on every table: yes, cheap and useful.
// - Contributors: freeform string per glossary — no table, no FK.
// - ExchangeRate: single-row table (id INTEGER PK CHECK(id=1)), seeded with one row.
//   Expenses store their own captured rate + INR equivalent (denormalized on purpose:
//   never recomputed, survives later rate changes).

import { sqliteTable, integer, real, text, check } from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";

export const CURRENCIES = ["INR", "USD"] as const;
export const EXPENSE_CATEGORIES = [
  "groceries",
  "dining",
  "utilities",
  "rent",
  "travel",
  "shopping",
  "health",
  "education",
  "household",
  "other",
] as const;

export type Currency = (typeof CURRENCIES)[number];
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export const expenses = sqliteTable(
  "expenses",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    amountMinor: integer("amount_minor").notNull(), // paise or cents per currency
    currency: text("currency", { enum: CURRENCIES }).notNull(),
    // present when currency is USD: rate used at entry (INR per USD) and INR value
    capturedRate: integer("captured_rate"), // basis points, INR per USD
    amountInrMinor: integer("amount_inr_minor"), // paise
    category: text("category", { enum: EXPENSE_CATEGORIES }).$type<ExpenseCategory>().notNull(),
    paidBy: text("paid_by").notNull(), // Contributor: freeform label
    date: text("date").notNull(), // ISO yyyy-mm-dd
    description: text("description"),
    createdAt: text("created_at").notNull().default(sql`(unixepoch())`),
    updatedAt: text("updated_at").notNull().default(sql`(unixepoch())`),
  },
  (t) => [
    check("expenses_currency", sql`${t.currency} in ('INR', 'USD')`),
    check("expenses_amount_positive", sql`${t.amountMinor} > 0`),
    check("expenses_usd_rate", sql`${t.currency} != 'USD' or (${t.capturedRate} is not null and ${t.amountInrMinor} is not null)`),
  ],
);

export const loans = sqliteTable(
  "loans",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    name: text("name").notNull(),
    principalMinor: integer("principal_minor").notNull(),
    currency: text("currency", { enum: CURRENCIES }).notNull(),
    annualRateBps: integer("annual_rate_bps").notNull(), // 8.5% → 850
    tenureMonths: integer("tenure_months").notNull(),
    startDate: text("start_date").notNull(), // ISO yyyy-mm-dd
    paidBy: text("paid_by").notNull(),
    createdAt: text("created_at").notNull().default(sql`(unixepoch())`),
    updatedAt: text("updated_at").notNull().default(sql`(unixepoch())`),
  },
  (t) => [
    check("loans_tenure_positive", sql`${t.tenureMonths} > 0`),
    check("loans_rate_nonnegative", sql`${t.annualRateBps} >= 0`),
  ],
);

export const prepayments = sqliteTable(
  "prepayments",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    loanId: integer("loan_id")
      .notNull()
      .references(() => loans.id, { onDelete: "cascade" }),
    amountMinor: integer("amount_minor").notNull(),
    currency: text("currency", { enum: CURRENCIES }).notNull(),
    date: text("date").notNull(), // ISO yyyy-mm-dd; ordering = (date, id)
    createdAt: text("created_at").notNull().default(sql`(unixepoch())`),
    updatedAt: text("updated_at").notNull().default(sql`(unixepoch())`),
  },
  (t) => [check("prepayments_amount_positive", sql`${t.amountMinor} > 0`)],
);

export const investments = sqliteTable(
  "investments",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    name: text("name"), // optional label; notes covers "other" detail
    // current corpus value, paise/cents — per glossary this is maintained value, not history
    currentValueMinor: integer("current_value_minor").notNull(),
    currency: text("currency", { enum: CURRENCIES }).notNull(),
    type: text("type").$type<
      | "stock"
      | "mutual_fund"
      | "etf"
      | "fixed_deposit"
      | "ppf"
      | "epf"
      | "cash"
      | "rsu"
      | "espp"
      | "other"
    >().notNull(),
    sipAmountMinor: integer("sip_amount_minor"), // null = no SIP
    sipDayOfMonth: integer("sip_day_of_month"), // 1–28
    expectedReturnBps: integer("expected_return_bps"), // annual, basis points; null for cash
    grantPriceMinor: integer("grant_price_minor"), // RSU/ESPP only
    shares: real("shares"), // stock-based holdings; fractional (ESPP/RSU)
    startDate: text("start_date").notNull(),
    paidBy: text("paid_by").notNull(),
    notes: text("notes"),
    createdAt: text("created_at").notNull().default(sql`(unixepoch())`),
    updatedAt: text("updated_at").notNull().default(sql`(unixepoch())`),
  },
  (t) => [
    check("investments_sip_day", sql`${t.sipDayOfMonth} is null or (${t.sipDayOfMonth} between 1 and 28)`),
    check("investments_sip_pair", sql`(${t.sipAmountMinor} is null) = (${t.sipDayOfMonth} is null)`),
    check("investments_return_nonnegative", sql`${t.expectedReturnBps} is null or ${t.expectedReturnBps} >= 0`),
  ],
);

export const exchangeRates = sqliteTable("exchange_rates", {
  id: integer("id").primaryKey(), // single row, always 1
  rateBps: integer("rate_bps").notNull(), // INR per USD, basis points
  source: text("source").notNull().default("manual"), // "manual" | "frankfurter"
  updatedAt: text("updated_at").notNull().default(sql`(unixepoch())`),
});

export type Expense = typeof expenses.$inferSelect;
export type NewExpense = typeof expenses.$inferInsert;
export type Loan = typeof loans.$inferSelect;
export type NewLoan = typeof loans.$inferInsert;
export type Prepayment = typeof prepayments.$inferSelect;
export type Investment = typeof investments.$inferSelect;
export type NewInvestment = typeof investments.$inferInsert;
export type ExchangeRate = typeof exchangeRates.$inferSelect;
