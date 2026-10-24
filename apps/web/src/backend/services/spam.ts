import "server-only";
import { env } from "@/backend/env";

/** Default: max 5 submissions per key (an IP) per 10 minutes. */
const DEFAULT_LIMIT = { max: 5, windowMs: 10 * 60 * 1000 };
const SWEEP_INTERVAL_MS = 60 * 1000;
/** `expiresAt` is when the key's newest hit leaves its window, so the sweep needs no per-key limit. */
const hits = new Map<string, { times: number[]; expiresAt: number }>();
let lastSweep = 0;

/**
 * TODO(spam): in-memory state resets on every serverless cold start and is not shared
 * between instances. Move to Upstash/Redis (or Cloudflare Turnstile) before launch.
 */
export function isRateLimited(
  key: string,
  { max, windowMs }: { max: number; windowMs: number } = DEFAULT_LIMIT,
): boolean {
  const now = Date.now();
  // Drop keys with no hit left in their window, or keys that never return would sit here forever.
  // Throttled so a flood of distinct keys cannot make every request walk the whole map.
  if (now - lastSweep >= SWEEP_INTERVAL_MS) {
    lastSweep = now;
    for (const [k, entry] of hits) if (entry.expiresAt <= now) hits.delete(k);
  }
  const recent = (hits.get(key)?.times ?? []).filter((time) => now - time < windowMs);
  recent.push(now);
  hits.set(key, { times: recent, expiresAt: now + windowMs });
  return recent.length > max;
}

export function clientIp(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
}

const SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const SITEVERIFY_TIMEOUT_MS = 5_000;

/**
 * Checks a Cloudflare Turnstile token. Call it first, before any database, email or rate-limit
 * work. Tokens are single-use. Fails closed: a non-200 answer, a network error or no answer within
 * 5 seconds all count as "not human". Nothing about the token or visitor is logged.
 */
export async function verifyTurnstile(token: string, ip: string): Promise<boolean> {
  const form = new URLSearchParams({ secret: env.TURNSTILE_SECRET_KEY, response: token });
  if (ip !== "unknown") form.set("remoteip", ip);
  try {
    const response = await fetch(SITEVERIFY_URL, {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(SITEVERIFY_TIMEOUT_MS),
    });
    if (!response.ok) return false;
    const result: { success?: unknown } = await response.json();
    return result.success === true;
  } catch {
    return false;
  }
}

/**
 * The bot check for a form whose token also goes to Supabase Auth as `captchaToken`. A token works
 * once, so when Supabase's own CAPTCHA protection is on (SUPABASE_CAPTCHA=1) Supabase does the
 * check and we must not use the token up first. Until then this server checks it, as before.
 */
export async function verifyBeforeSupabase(token: string, ip: string): Promise<boolean> {
  return env.SUPABASE_CAPTCHA || verifyTurnstile(token, ip);
}

/** True when Supabase Auth refused a request because its CAPTCHA check failed. */
export function isCaptchaError(error: { code?: string }): boolean {
  return error.code === "captcha_failed";
}
