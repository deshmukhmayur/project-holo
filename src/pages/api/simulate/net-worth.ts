import type { APIRoute } from "astro";
import { errorJson, json, parseJsonBody, validationError } from "../../../lib/api/helpers";
import { netWorthSimulationSchema, runNetWorthSimulation } from "../../../lib/api/simulation";

export const POST: APIRoute = async ({ request }) => {
  const body = await parseJsonBody(request);
  if (!body.ok) return errorJson(400, "Invalid JSON body");
  const parsed = netWorthSimulationSchema.safeParse(body.body);
  if (!parsed.success) return validationError(parsed.error.issues);
  return json(await runNetWorthSimulation(parsed.data));
};
