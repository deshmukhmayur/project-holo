import type { APIRoute } from "astro";
import { errorJson, json, notFound } from "../../../lib/api/helpers";
import { deleteLoan, getLoanDetail } from "../../../lib/api/loans";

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

export const DELETE: APIRoute = async ({ params }) => {
  const id = parseId(params.id);
  if (id === undefined) return errorJson(400, "Invalid id");
  const deleted = await deleteLoan(id);
  if (!deleted) return notFound("Loan");
  return new Response(null, { status: 204 });
};
