import type { APIRoute } from "astro";
import { errorJson, json, parseJsonBody, validationError } from "../../../lib/api/helpers";
import { createExpense, listExpenses } from "../../../lib/api/expenses";
import { expenseCreateSchema, expenseFilterSchema } from "../../../lib/api/schemas";

export const GET: APIRoute = async ({ url }) => {
  const parsed = expenseFilterSchema.safeParse(
    Object.fromEntries(url.searchParams.entries()),
  );
  if (!parsed.success) return validationError(parsed.error.issues);
  const expenses = await listExpenses(parsed.data);
  return json(expenses);
};

export const POST: APIRoute = async ({ request }) => {
  const body = await parseJsonBody(request);
  if (!body.ok) return errorJson(400, "Invalid JSON body");
  const parsed = expenseCreateSchema.safeParse(body.body);
  if (!parsed.success) return validationError(parsed.error.issues);
  const expense = await createExpense(parsed.data);
  return json(expense, 201);
};
