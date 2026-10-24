"use server";
import "server-only";
import { requestIp } from "@/backend/requestContext";
import { isCaptchaError, isRateLimited, verifyBeforeSupabase } from "@/backend/services/spam";
import { createSupabaseServerClient } from "@/backend/supabase/server";
import { BOT_CHECK_FAILED_MESSAGE } from "@ayurshuddhi/shared/constants";
import type { FormResult } from "@ayurshuddhi/shared/schemas/result";
import { botCheckMissing } from "@ayurshuddhi/shared/schemas/turnstile";
import { resendConfirmationSchema } from "@ayurshuddhi/shared/schemas/resendConfirmation";

/** Per IP: 5 resend requests an hour (Supabase also limits emails per address). */
const RESEND_LIMIT = { max: 5, windowMs: 60 * 60 * 1000 };

/**
 * Sends a new sign-up confirmation email, for a member whose link expired or was already used.
 * Answers the same way whether or not the address has an unconfirmed account, so it cannot be
 * used to find out who is registered. Only Supabase's own "too many emails" limit is reported,
 * which says nothing about the address.
 */
export async function resendConfirmationAction(input: unknown): Promise<FormResult> {
  const parsed = resendConfirmationSchema.safeParse(input);
  if (!parsed.success) {
    // The bot check comes first: no token (or a malformed one) is a failed check, whatever else is wrong.
    if (botCheckMissing(parsed.error)) {
      return { ok: false, code: "turnstile_failed", message: BOT_CHECK_FAILED_MESSAGE };
    }
    return {
      ok: false,
      message: "Please check the highlighted fields.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }
  // First, before any rate-limit or Supabase work (each request sends an email).
  const ip = await requestIp();
  if (!(await verifyBeforeSupabase(parsed.data.turnstileToken, ip))) {
    return { ok: false, code: "turnstile_failed", message: BOT_CHECK_FAILED_MESSAGE };
  }
  if (isRateLimited(`resend:${ip}`, RESEND_LIMIT)) {
    return {
      ok: false,
      code: "rate_limited",
      message: "Too many requests. Please try again in an hour.",
    };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.resend({
    type: "signup",
    email: parsed.data.email,
    // Single-use: Supabase checks it itself once its CAPTCHA protection is on, and ignores it before.
    options: { captchaToken: parsed.data.turnstileToken },
  });
  if (error && isCaptchaError(error)) {
    return { ok: false, code: "turnstile_failed", message: BOT_CHECK_FAILED_MESSAGE };
  }
  if (error && (error.status === 429 || error.code?.includes("rate_limit"))) {
    return {
      ok: false,
      code: "rate_limited",
      message: "We've just sent one. Please wait a minute before asking for another.",
    };
  }
  // Any other outcome (including an unknown or already-confirmed address) looks the same.
  return { ok: true };
}
