import "server-only";
import { adminUrl, env } from "@/backend/env";

const SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const SITEVERIFY_TIMEOUT_MS = 5_000;

/**
 * Checks a Cloudflare Turnstile token. Call it before any sign-in work. Tokens are single-use.
 * Fails closed: a non-200 answer, a network error or no answer within 5 seconds all count as
 * "not human". Nothing about the token or the visitor is logged.
 */
export async function verifyTurnstile(token: string): Promise<boolean> {
  const form = new URLSearchParams({ secret: env.TURNSTILE_SECRET_KEY, response: token });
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
      result.hostname === new URL(adminUrl()).hostname &&
      result.action === "staff-sign-in"
    );
  } catch {
    return false;
  }
}

/**
 * The bot check for a form whose token also goes to Supabase Auth as `captchaToken`. A token works
 * once, so when Supabase's own CAPTCHA protection is on (SUPABASE_CAPTCHA=1) Supabase does the
 * check and we must not use the token up first. Until then this server checks it.
 */
export async function verifyBeforeSupabase(token: string): Promise<boolean> {
  return env.SUPABASE_CAPTCHA || verifyTurnstile(token);
}
