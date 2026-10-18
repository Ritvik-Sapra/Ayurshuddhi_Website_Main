import "server-only";

/** Default: max 5 submissions per key (an IP) per 10 minutes. */
const DEFAULT_LIMIT = { max: 5, windowMs: 10 * 60 * 1000 };
const hits = new Map<string, number[]>();

/**
 * TODO(spam): in-memory state resets on every serverless cold start and is not shared
 * between instances. Move to Upstash/Redis (or Cloudflare Turnstile) before launch.
 */
export function isRateLimited(
  key: string,
  { max, windowMs }: { max: number; windowMs: number } = DEFAULT_LIMIT,
): boolean {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((time) => now - time < windowMs);
  recent.push(now);
  hits.set(key, recent);
  return recent.length > max;
}

export function clientIp(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
}

/**
 * TODO(spam): verify a Cloudflare Turnstile token here once TURNSTILE_SECRET_KEY is set:
 * POST https://challenges.cloudflare.com/turnstile/v0/siteverify
 */
export async function verifyTurnstile(): Promise<boolean> {
  return true;
}
