import type { APIRoute } from "astro";
import { json } from "../../lib/api/helpers";
import { listContributors } from "../../lib/api/expenses";

export const GET: APIRoute = async () => json(await listContributors());
