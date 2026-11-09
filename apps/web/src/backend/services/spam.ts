import "server-only";
import { siteUrl } from "@/shared/publicEnv";
import { env } from "@/backend/env";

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
    const result: { success?: unknown; hostname?: unknown; action?: unknown } =
      await response.json();
    return (
      result.success === true &&
      result.hostname === new URL(siteUrl).hostname &&
      result.action === "web-form"
    );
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
