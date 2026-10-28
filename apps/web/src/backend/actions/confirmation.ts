"use server";
import "server-only";
import { requestIp } from "@/backend/requestContext";
import { checkRateLimit } from "@/backend/services/rateLimit";
import { isCaptchaError, verifyBeforeSupabase } from "@/backend/services/spam";
import { createSupabaseServerClient } from "@/backend/supabase/server";
import { BOT_CHECK_FAILED_MESSAGE } from "@ayurshuddhi/shared/constants";
import type { FormResult } from "@ayurshuddhi/shared/schemas/result";
import { botCheckMissing } from "@ayurshuddhi/shared/schemas/turnstile";
import { resendConfirmationSchema } from "@ayurshuddhi/shared/schemas/resendConfirmation";

/** Per IP, and per email: 5 resend requests an hour (Supabase also limits emails per address). */
const RESEND_LIMIT = { max: 5, windowMs: 60 * 60 * 1000 };

/**
 * Sends a new sign-up confirmation email, for a member whose link expired or was already used.
 * Answers the same way whether or not the address has an unconfirmed account, so it cannot be
 * used to find out who is registered. That includes Supabase's per-address "too many emails" 429:
 * only this server's own per-IP limit is reported, which says nothing about the address.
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
  const limited = await checkRateLimit(
    "resend",
    [`ip:${ip}`, `email:${parsed.data.email.trim().toLowerCase()}`],
    RESEND_LIMIT,
  );
  if (limited === "unavailable") {
    return { ok: false, message: "Something went wrong on our side. Please try again." };
  }
  if (limited === "limited") {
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
  // Any other outcome looks the same, Supabase's per-address "too many emails" 429 included
  // (an unknown, confirmed or just-emailed address all get the same answer).
  return { ok: true };
}
