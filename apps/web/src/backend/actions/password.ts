"use server";
import "server-only";
import { redirect } from "next/navigation";
import { withRecoveryGrant } from "@/backend/services/recoveryGrant";
import { requestIp } from "@/backend/requestContext";
import { checkRateLimit } from "@/backend/services/rateLimit";
import { isCaptchaError, verifyBeforeSupabase } from "@/backend/services/spam";
import { createSupabaseServerClient } from "@/backend/supabase/server";
import { BOT_CHECK_FAILED_MESSAGE } from "@ayurshuddhi/shared/constants";
import { forgotPasswordSchema, resetPasswordSchema } from "@ayurshuddhi/shared/schemas/password";
import type { FormResult } from "@ayurshuddhi/shared/schemas/result";
import { botCheckMissing } from "@ayurshuddhi/shared/schemas/turnstile";
import { RESET_PASSWORD_PATH } from "@ayurshuddhi/shared/safeNextPath";
import { siteUrl } from "@/shared/publicEnv";

/** Per IP: 5 reset emails an hour. */
const FORGOT_LIMIT = { max: 5, windowMs: 60 * 60 * 1000 };

/**
 * Sends a password-reset link. Always answers the same way whether or not the address has an
 * account (and whether or not sending worked), so it cannot be used to find out who is registered.
 */
export async function forgotPasswordAction(input: unknown): Promise<FormResult> {
  const parsed = forgotPasswordSchema.safeParse(input);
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
    "forgot",
    [`ip:${ip}`, `email:${parsed.data.email.trim().toLowerCase()}`],
    FORGOT_LIMIT,
  );
  if (limited === "limited") {
    return { ok: false, message: "Too many requests. Please try again in an hour." };
  }
  if (limited === "unavailable") {
    return { ok: false, message: "Something went wrong on our side. Please try again." };
  }

  const supabase = await createSupabaseServerClient();
  // The configured site URL, never a request header: Origin and X-Forwarded-Host are the caller's to forge.
  const redirectTo = `${siteUrl}/auth/callback?next=${encodeURIComponent(RESET_PASSWORD_PATH)}`;
  try {
    const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
      redirectTo,
      // Single-use: Supabase checks it itself once its CAPTCHA protection is on, and ignores it before.
      captchaToken: parsed.data.turnstileToken,
    });
    // Only a failed bot check is reported (it says nothing about the address). Every other error,
    // including "no such user" and Supabase's per-address email limit, gets the same answer as
    // success. Only its code is logged (never the address), so a broken email setup is visible.
    if (error && isCaptchaError(error)) {
      return { ok: false, code: "turnstile_failed", message: BOT_CHECK_FAILED_MESSAGE };
    }
    if (error) console.error("[forgot-password] Supabase error:", error.code ?? error.status);
  } catch {
    console.error("[forgot-password] request failed");
  }
  return { ok: true };
}

/**
 * Sets a new password for the member signed in by the reset link, signs out their other sessions
 * and continues to the profile.
 */
export async function resetPasswordAction(input: unknown): Promise<FormResult> {
  const parsed = resetPasswordSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: "Please check the highlighted fields.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const supabase = await createSupabaseServerClient();
  const result = await withRecoveryGrant(() =>
    supabase.auth.updateUser({ password: parsed.data.password }),
  ).catch(() => null);
  if (!result) {
    return {
      ok: false,
      code: "session_expired",
      message: "Your reset link has expired. Please request a new one.",
    };
  }
  const { error } = result;
  if (error) {
    if (error.code === "same_password") {
      return {
        ok: false,
        message: "Please choose a password you haven't used before.",
        fieldErrors: { password: ["Please choose a different password from your current one"] },
      };
    }
    if (error.code === "weak_password") {
      return {
        ok: false,
        message: "Please choose a stronger password.",
        fieldErrors: { password: ["Please choose a stronger password"] },
      };
    }
    return { ok: false, message: "We couldn't change your password. Please try again." };
  }

  // Anyone else signed in to this account (perhaps whoever prompted the reset) is signed out.
  await supabase.auth.signOut({ scope: "others" });
  redirect("/profile");
}
