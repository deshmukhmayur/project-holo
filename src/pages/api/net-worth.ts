import type { APIRoute } from "astro";
import { json } from "../../lib/api/helpers";
import { getNetWorthSnapshot } from "../../lib/api/net-worth";

export const GET: APIRoute = async () => json(await getNetWorthSnapshot());
