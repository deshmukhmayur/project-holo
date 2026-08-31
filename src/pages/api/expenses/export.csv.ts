import type { APIRoute } from "astro";
import { validationError } from "../../../lib/api/helpers";
import { listExpenses } from "../../../lib/api/expenses";
import { expenseFilterSchema } from "../../../lib/api/schemas";
import { toMajor } from "../../../lib/money";

function csvEscape(value: string | number | null): string {
  const s = value == null ? "" : String(value);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export const GET: APIRoute = async ({ url }) => {
  const parsed = expenseFilterSchema.safeParse(
    Object.fromEntries(url.searchParams.entries()),
  );
  if (!parsed.success) return validationError(parsed.error.issues);
  const expenses = await listExpenses(parsed.data);

  const header = "id,date,category,paid_by,currency,amount,amount_inr,captured_rate,description";
  const lines = expenses.map((e) =>
    [
      e.id,
      e.date,
      e.category,
      e.paidBy,
      e.currency,
      toMajor(e.amountMinor),
      e.amountInrMinor != null ? toMajor(e.amountInrMinor) : "",
      e.capturedRate != null ? e.capturedRate / 10_000 : "",
      e.description,
    ]
      .map(csvEscape)
      .join(","),
  );
  return new Response([header, ...lines].join("\n") + "\n", {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": 'attachment; filename="expenses.csv"',
    },
  });
};
