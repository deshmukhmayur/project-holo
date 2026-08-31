import type { APIRoute } from "astro";
import { errorJson, json, notFound, parseJsonBody, validationError } from "../../../../../lib/api/helpers";
import { addPrepayment, getLoanDetail } from "../../../../../lib/api/loans";
import { prepaymentCreateSchema } from "../../../../../lib/api/loans-schemas";

function parseId(raw: string | undefined): number | undefined {
  if (!raw || !/^\d+$/.test(raw)) return undefined;
  return Number(raw);
}

export const POST: APIRoute = async ({ params, request }) => {
  const loanId = parseId(params.id);
  if (loanId === undefined) return errorJson(400, "Invalid id");
  const body = await parseJsonBody(request);
  if (!body.ok) return errorJson(400, "Invalid JSON body");
  const parsed = prepaymentCreateSchema.safeParse(body.body);
  if (!parsed.success) return validationError(parsed.error.issues);

  const result = await addPrepayment(loanId, parsed.data);
  if ("error" in result) {
    if (result.error === "not found") return notFound("Loan");
    if (result.error === "currency mismatch") return errorJson(400, "Prepayment currency must match the loan");
    if (result.error === "prepayment before loan start") return errorJson(400, "Prepayment date is before the loan start date");
    return errorJson(400, result.error);
  }
  return json(result, 201);
};
