import type { APIRoute } from "astro";
import { errorJson, json, notFound } from "../../../../../lib/api/helpers";
import { deletePrepayment, getLoanDetail } from "../../../../../lib/api/loans";

function parseId(raw: string | undefined): number | undefined {
  if (!raw || !/^\d+$/.test(raw)) return undefined;
  return Number(raw);
}

export const DELETE: APIRoute = async ({ params }) => {
  const loanId = parseId(params.id);
  const pid = parseId(params.pid);
  if (loanId === undefined || pid === undefined) return errorJson(400, "Invalid id");
  const deleted = await deletePrepayment(loanId, pid);
  if (!deleted) return notFound("Prepayment");
  return json(await getLoanDetail(loanId));
};
