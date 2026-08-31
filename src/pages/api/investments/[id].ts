import type { APIRoute } from "astro";
import { errorJson, json, notFound, parseJsonBody, validationError } from "../../../lib/api/helpers";
import { deleteInvestment, getInvestment, updateInvestment } from "../../../lib/api/investments";
import { investmentUpdateSchema } from "../../../lib/api/investments-schemas";

function parseId(raw: string | undefined): number | undefined {
  if (!raw || !/^\d+$/.test(raw)) return undefined;
  return Number(raw);
}

export const GET: APIRoute = async ({ params }) => {
  const id = parseId(params.id);
  if (id === undefined) return errorJson(400, "Invalid id");
  const investment = await getInvestment(id);
  if (!investment) return notFound("Investment");
  return json(investment);
};

export const PUT: APIRoute = async ({ params, request }) => {
  const id = parseId(params.id);
  if (id === undefined) return errorJson(400, "Invalid id");
  const body = await parseJsonBody(request);
  if (!body.ok) return errorJson(400, "Invalid JSON body");
  const parsed = investmentUpdateSchema.safeParse(body.body);
  if (!parsed.success) return validationError(parsed.error.issues);
  const investment = await updateInvestment(id, parsed.data);
  if (!investment) return notFound("Investment");
  return json(investment);
};

export const DELETE: APIRoute = async ({ params }) => {
  const id = parseId(params.id);
  if (id === undefined) return errorJson(400, "Invalid id");
  const deleted = await deleteInvestment(id);
  if (!deleted) return notFound("Investment");
  return new Response(null, { status: 204 });
};
