import type { APIRoute } from "astro";
import { errorJson, json, parseJsonBody, validationError } from "../../../lib/api/helpers";
import { createInvestment, listInvestments } from "../../../lib/api/investments";
import { investmentCreateSchema } from "../../../lib/api/investments-schemas";

export const GET: APIRoute = async () => json(await listInvestments());

export const POST: APIRoute = async ({ request }) => {
  const body = await parseJsonBody(request);
  if (!body.ok) return errorJson(400, "Invalid JSON body");
  const parsed = investmentCreateSchema.safeParse(body.body);
  if (!parsed.success) return validationError(parsed.error.issues);
  const investment = await createInvestment(parsed.data);
  return json(investment, 201);
};
