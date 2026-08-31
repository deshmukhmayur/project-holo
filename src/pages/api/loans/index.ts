import type { APIRoute } from "astro";
import { errorJson, json, parseJsonBody, validationError } from "../../../lib/api/helpers";
import { createLoan, listLoans } from "../../../lib/api/loans";
import { loanCreateSchema } from "../../../lib/api/loans-schemas";

export const GET: APIRoute = async ({ url }) => {
  const includePaidOff = url.searchParams.get("includePaidOff") === "1";
  return json(await listLoans(includePaidOff));
};

export const POST: APIRoute = async ({ request }) => {
  const body = await parseJsonBody(request);
  if (!body.ok) return errorJson(400, "Invalid JSON body");
  const parsed = loanCreateSchema.safeParse(body.body);
  if (!parsed.success) return validationError(parsed.error.issues);
  const loan = await createLoan(parsed.data);
  return json(loan, 201);
};
