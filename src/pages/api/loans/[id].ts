import type { APIRoute } from "astro";
import { errorJson, json, notFound, parseJsonBody, validationError } from "../../../lib/api/helpers";
import { deleteLoan, getLoanDetail, updateLoan } from "../../../lib/api/loans";
import { loanCreateSchema } from "../../../lib/api/loans-schemas";

function parseId(raw: string | undefined): number | undefined {
  if (!raw || !/^\d+$/.test(raw)) return undefined;
  return Number(raw);
}

export const GET: APIRoute = async ({ params }) => {
  const id = parseId(params.id);
  if (id === undefined) return errorJson(400, "Invalid id");
  const detail = await getLoanDetail(id);
  if (!detail) return notFound("Loan");
  return json(detail);
};

export const PUT: APIRoute = async ({ params, request }) => {
  const id = parseId(params.id);
  if (id === undefined) return errorJson(400, "Invalid id");
  const body = await parseJsonBody(request);
  if (!body.ok) return errorJson(400, "Invalid JSON body");
  const parsed = loanCreateSchema.safeParse(body.body);
  if (!parsed.success) return validationError(parsed.error.issues);
  const loan = await updateLoan(id, parsed.data);
  if (!loan) return notFound("Loan");
  return json(loan);
};

export const DELETE: APIRoute = async ({ params }) => {
  const id = parseId(params.id);
  if (id === undefined) return errorJson(400, "Invalid id");
  const deleted = await deleteLoan(id);
  if (!deleted) return notFound("Loan");
  return new Response(null, { status: 204 });
};
