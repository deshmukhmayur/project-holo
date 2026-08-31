import type { APIContext } from "astro";

export function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json" },
  });
}

export function errorJson(
  status: number,
  error: string,
  details?: unknown,
): Response {
  return json(details === undefined ? { error } : { error, details }, status);
}

export function notFound(what = "Resource"): Response {
  return errorJson(404, `${what} not found`);
}

export function validationError(details: unknown): Response {
  return errorJson(400, "Validation failed", details);
}

export async function parseJsonBody(
  request: APIContext["request"],
): Promise<{ ok: true; body: unknown } | { ok: false }> {
  try {
    return { ok: true, body: await request.json() };
  } catch {
    return { ok: false };
  }
}
