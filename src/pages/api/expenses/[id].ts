import type { APIRoute } from "astro";
import { errorJson, json, notFound, parseJsonBody, validationError } from "../../../lib/api/helpers";
import { deleteExpense, getExpense, updateExpense } from "../../../lib/api/expenses";
import { expenseUpdateSchema } from "../../../lib/api/schemas";

function parseId(raw: string | undefined): number | undefined {
  if (!raw || !/^\d+$/.test(raw)) return undefined;
  return Number(raw);
}

export const GET: APIRoute = async ({ params }) => {
  const id = parseId(params.id);
  if (id === undefined) return errorJson(400, "Invalid id");
  const expense = await getExpense(id);
  if (!expense) return notFound("Expense");
  return json(expense);
};

export const PUT: APIRoute = async ({ params, request }) => {
  const id = parseId(params.id);
  if (id === undefined) return errorJson(400, "Invalid id");
  const body = await parseJsonBody(request);
  if (!body.ok) return errorJson(400, "Invalid JSON body");
  const parsed = expenseUpdateSchema.safeParse(body.body);
  if (!parsed.success) return validationError(parsed.error.issues);
  const expense = await updateExpense(id, parsed.data);
  if (!expense) return notFound("Expense");
  return json(expense);
};

export const DELETE: APIRoute = async ({ params }) => {
  const id = parseId(params.id);
  if (id === undefined) return errorJson(400, "Invalid id");
  const deleted = await deleteExpense(id);
  if (!deleted) return notFound("Expense");
  return new Response(null, { status: 204 });
};
