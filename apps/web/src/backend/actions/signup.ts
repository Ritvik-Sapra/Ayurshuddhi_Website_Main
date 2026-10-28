"use server";
import "server-only";
import { redirect } from "next/navigation";
import { requestIp } from "@/backend/requestContext";
import { checkRateLimit } from "@/backend/services/rateLimit";
import { isCaptchaError, verifyBeforeSupabase } from "@/backend/services/spam";
import { createSupabaseServerClient } from "@/backend/supabase/server";
import type { FormResult } from "@ayurshuddhi/shared/schemas/result";
import { botCheckMissing } from "@ayurshuddhi/shared/schemas/turnstile";
import { signUpSchema } from "@ayurshuddhi/shared/schemas/signup";
import {
  BOT_CHECK_FAILED_MESSAGE,
  PRIVACY_VERSION,
  TERMS_VERSION,
} from "@ayurshuddhi/shared/constants";
import { safeNextPath } from "@ayurshuddhi/shared/safeNextPath";

/** Per IP: 5 sign-up attempts an hour. */
const SIGNUP_LIMIT = { max: 5, windowMs: 60 * 60 * 1000 };

/** Supabase errors that mean "too many emails or requests" (429 or an over_*_rate_limit code). */
function isRateLimitError(error: { code?: string; status?: number }): boolean {
  return error.status === 429 || (error.code?.includes("rate_limit") ?? false);
}

/**
 * Email sign-up. Supabase emails a confirmation link (its template points at /auth/confirm,
 * which verifies the token), so no redirect URL is passed. There is no checkbox: the form says
 * that creating an account means agreeing to the Terms and Privacy Policy, and this action notes
 * the versions the member was shown in their sign-up metadata (set here from our constants, never
 * from the request). NOTHING is written to our own tables: until the link is clicked the address
 * is unproven, and anyone can type anyone's email. /auth/confirm records the consent once it is.
 * The same "check your email" answer is given whether or not the address already has an account,
 * so the form cannot be used to find out who is registered.
 */
export async function signUpAction(input: unknown, next: unknown): Promise<FormResult> {
  const parsed = signUpSchema.safeParse(input);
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
  // Honeypot filled: a bot. Look successful, and never reach Supabase (no account, no email).
  if (parsed.data.website) return { ok: true, checkEmail: true };
  // First, before any rate-limit or Supabase work (each sign-up sends an email).
  const ip = await requestIp();
  if (!(await verifyBeforeSupabase(parsed.data.turnstileToken, ip))) {
    return { ok: false, code: "turnstile_failed", message: BOT_CHECK_FAILED_MESSAGE };
  }
  const limited = await checkRateLimit(
    "signup",
    [`ip:${ip}`, `email:${parsed.data.email.trim().toLowerCase()}`],
    SIGNUP_LIMIT,
  );
  if (limited === "limited") {
    return { ok: false, message: "Too many attempts. Please try again in an hour." };
  }
  if (limited === "unavailable") {
    return { ok: false, message: "Something went wrong on our side. Please try again." };
  }

  const { email, password, fullName, phone, turnstileToken } = parsed.data;
  const target = safeNextPath(typeof next === "string" ? next : null);
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      // Single-use: Supabase checks it itself once its CAPTCHA protection is on, and ignores it before.
      captchaToken: turnstileToken,
      data: {
        full_name: fullName,
        phone,
        terms_version: TERMS_VERSION,
        privacy_version: PRIVACY_VERSION,
      },
    },
  });

  if (error) {
    if (isCaptchaError(error)) {
      return { ok: false, code: "turnstile_failed", message: BOT_CHECK_FAILED_MESSAGE };
    }
    if (error.code === "weak_password") {
      return {
        ok: false,
        message: "Please choose a stronger password.",
        fieldErrors: { password: ["Please choose a stronger password"] },
      };
    }
    // Supabase limits emails per address too, so this 429 would tell a caller that the address
    // was just used: answer as if it worked, like an existing address below.
    if (isRateLimitError(error)) return { ok: true, checkEmail: true };
    // An existing address (when email confirmation is off): answer as if it worked.
    if (error.code === "user_already_exists" || error.code === "email_exists") {
      return { ok: true, checkEmail: true };
    }
    return { ok: false, message: "We couldn't create your account. Please try again." };
  }

  // Email confirmation off in the Supabase dashboard: already signed in. (No consent is recorded
  // here, so it is still asked for before booking or contacting, like any member without a record.)
  if (data.session) redirect(target);
  return { ok: true, checkEmail: true };
}
