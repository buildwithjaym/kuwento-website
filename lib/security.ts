import { createHash } from "node:crypto";

/**
 * Creates a short, non-reversible pseudonymous identifier for rate limiting.
 * The raw IP address / user agent is never stored or logged.
 */
export function hashSubmitter(input: {
  ip?: string | null;
  userAgent?: string | null;
  scope: string;
}): string {
  const salt =
    process.env.RATE_LIMIT_SALT ??
    process.env.SUPABASE_SERVICE_ROLE_KEY ??
    "kwento-local-salt";
  return createHash("sha256")
    .update(`${salt}|${input.scope}|${input.ip ?? "unknown"}|${input.userAgent ?? ""}`)
    .digest("hex")
    .slice(0, 48);
}

/** Extracts the best-effort client IP from forwarded headers. */
export function extractClientIp(headers: Headers): string | null {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || null;
  return headers.get("x-real-ip") ?? headers.get("cf-connecting-ip") ?? null;
}
