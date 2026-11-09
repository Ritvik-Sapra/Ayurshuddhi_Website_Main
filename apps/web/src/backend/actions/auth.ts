"use server";
import "server-only";
import { redirect } from "next/navigation";
import { requestIp } from "@/backend/requestContext";
import { checkRateLimit } from "@/backend/services/rateLimit";
import { isCaptchaError, verifyBeforeSupabase } from "@/backend/services/spam";
import { createSupabaseServerClient } from "@/backend/supabase/server";
import { clearRecoveryGrant } from "@/backend/services/recoveryGrant";
import { safeNextPath } from "@ayurshuddhi/shared/safeNextPath";
import { siteUrl } from "@/shared/publicEnv";
import { BOT_CHECK_FAILED_MESSAGE } from "@ayurshuddhi/shared/constants";
import type { FormResult } from "@ayurshuddhi/shared/schemas/result";
import { signInSchema } from "@ayurshuddhi/shared/schemas/signin";
import { botCheckMissing } from "@ayurshuddhi/shared/schemas/turnstile";

/** Per IP, and per email: 20 password sign-in attempts every 10 minutes. */
const SIGNIN_LIMIT = { max: 20, windowMs: 10 * 60 * 1000 };

/**
 * Email and password sign-in. The Turnstile token is verified with Cloudflare here, on the server,
 * before any credential is tried (or left to Supabase's own CAPTCHA check once SUPABASE_CAPTCHA=1);
 * a missing, invalid or unverifiable token blocks the sign-in. The session cookies are set by this
 * action, so the browser never talks to Supabase Auth with the password.
 */
export async function signInAction(input: unknown): Promise<FormResult> {
  const parsed = signInSchema.safeParse(input);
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
  const { email, password, turnstileToken } = parsed.data;

  const ip = await requestIp();
  if (!(await verifyBeforeSupabase(turnstileToken, ip))) {
    return { ok: false, code: "turnstile_failed", message: BOT_CHECK_FAILED_MESSAGE };
  }
  const limited = await checkRateLimit(
    "signin",
    [`ip:${ip}`, `email:${email.trim().toLowerCase()}`],
    SIGNIN_LIMIT,
  );
  if (limited === "limited") {
    return { ok: false, message: "Too many attempts. Please try again in a few minutes." };
  }
  // Fail closed: with no working counter, no password is tried.
  if (limited === "unavailable") {
    return { ok: false, message: "We couldn't sign you in. Please try again." };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({
    email,
    password,
    options: { captchaToken: turnstileToken },
  });
  if (!error) return { ok: true };
  if (isCaptchaError(error)) {
    return { ok: false, code: "turnstile_failed", message: BOT_CHECK_FAILED_MESSAGE };
  }
  // Credential failures are 400s; anything else (network, rate limit) gets the generic text.
  return error.status === 400
    ? { ok: false, code: "invalid_credentials", message: "Invalid email or password." }
    : { ok: false, message: "We couldn't sign you in. Please try again." };
}

/** Start OAuth on the server so the PKCE verifier and session can both be HttpOnly. */
export async function googleSignInAction(next: unknown): Promise<string | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${siteUrl}/auth/callback?next=${encodeURIComponent(safeNextPath(next))}`,
      skipBrowserRedirect: true,
    },
  });
  return error ? null : data.url;
}

/** Revokes all sessions in Supabase and clears this browser’s cookies. */
export async function signOutAction(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  await clearRecoveryGrant().catch(() => {});
  let globalFailed = false;
  try {
    const { error } = await supabase.auth.signOut({ scope: "global" });
    globalFailed = Boolean(error);
  } catch {
    globalFailed = true;
  }
  if (globalFailed) {
    // Local sign-out clears the session before reporting any revocation error.
    await supabase.auth.signOut({ scope: "local" });
    redirect("/login?signout=local");
  }
  redirect("/login");
}
