/**
 * Lightweight request gate for sensitive API routes.
 *
 * Trust model (checked in order):
 * 1. If API_SECRET is set, require `Authorization: Bearer <secret>`.
 * 2. Otherwise, only allow requests from loopback addresses (localhost-only mode).
 *
 * This keeps the app usable for local/dev deployments while preventing
 * anonymous access when deployed publicly with a secret configured.
 */

const API_SECRET = process.env.API_SECRET ?? "";

const LOOPBACK = new Set(["127.0.0.1", "::1", "::ffff:127.0.0.1", "localhost"]);

function isLoopback(request: Request): boolean {
  // Next.js forwards the client IP in x-forwarded-for when behind a proxy,
  // and in x-real-ip from its own server. Both are checked.
  const forwarded = request.headers.get("x-forwarded-for");
  const realIp = request.headers.get("x-real-ip");
  const ip = realIp ?? forwarded?.split(",")[0]?.trim() ?? "";
  return LOOPBACK.has(ip);
}

/**
 * Returns a 401/403 Response if the request is untrusted, or null if allowed.
 */
export function gateRequest(request: Request): Response | null {
  if (API_SECRET) {
    const auth = request.headers.get("authorization") ?? "";
    if (auth === `Bearer ${API_SECRET}`) return null; // allowed
    return Response.json(
      { error: "unauthorized", hint: "Provide Authorization: Bearer <API_SECRET>" },
      { status: 401 },
    );
  }

  // No secret configured — localhost-only mode
  if (isLoopback(request)) return null; // allowed
  return Response.json(
    { error: "forbidden", hint: "Set API_SECRET env var to allow remote access" },
    { status: 403 },
  );
}
