"use server";
import "server-only";
import { requestIp } from "@/backend/requestContext";
import { isRateLimited } from "@/backend/services/spam";
import { createSupabaseServerClient } from "@/backend/supabase/server";
import type { FormResult } from "@ayurshuddhi/shared/schemas/result";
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
    return {
      ok: false,
      message: "Please check the highlighted fields.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }
  if (isRateLimited(`resend:${await requestIp()}`, RESEND_LIMIT)) {
    return {
      ok: false,
      code: "rate_limited",
      message: "Too many requests. Please try again in an hour.",
    };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.resend({ type: "signup", email: parsed.data.email });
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
