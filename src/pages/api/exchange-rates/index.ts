import type { APIRoute } from "astro";
import { errorJson, json, parseJsonBody } from "../../../lib/api/helpers";
import {
  fetchExchangeRate,
  getExchangeRate,
  setExchangeRateManual,
} from "../../../lib/api/exchange-rates";
import { exchangeRateSetSchema } from "../../../lib/api/schemas";

export const GET: APIRoute = async () => json(await getExchangeRate());

export const POST: APIRoute = async ({ request }) => {
  const body = await parseJsonBody(request);
  // Empty body (or no body): fetch from Frankfurter with last-known fallback.
  if (!body.ok || body.body == null || (typeof body.body === "object" && Object.keys(body.body).length === 0)) {
    const result = await fetchExchangeRate();
    return json(result);
  }
  const parsed = exchangeRateSetSchema.safeParse(body.body);
  if (!parsed.success) return errorJson(400, "Validation failed", parsed.error.issues);
  if (parsed.data.rateBps == null) {
    return errorJson(400, "Validation failed", [
      { path: ["rateBps"], message: "rateBps is required for a manual set" },
    ]);
  }
  const rate = await setExchangeRateManual(parsed.data.rateBps);
  return json(rate);
};
