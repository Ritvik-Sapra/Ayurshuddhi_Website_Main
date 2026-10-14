"use server";
import "server-only";
import { redirect } from "next/navigation";
import { requestIp, requestOrigin } from "@/backend/requestContext";
import { recordConsent } from "@/backend/services/consent";
import { isRateLimited } from "@/backend/services/spam";
import { createSupabaseServerClient } from "@/backend/supabase/server";
import type { FormResult } from "@/shared/schemas/result";
import { signUpSchema } from "@/shared/schemas/signup";
import { safeNextPath } from "@/shared/safeNextPath";

/** Per IP: 5 sign-up attempts an hour. */
const SIGNUP_LIMIT = { max: 5, windowMs: 60 * 60 * 1000 };

/**
 * Email sign-up. Consent is checked here on the server (the schema accepts only consent === true)
 * and recorded against the new account. The same "check your email" answer is given whether or
 * not the address already has an account, so the form cannot be used to find out who is
 * registered.
 */
export async function signUpAction(input: unknown, next: unknown): Promise<FormResult> {
  const parsed = signUpSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: "Please check the highlighted fields.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }
  if (isRateLimited(`signup:${await requestIp()}`, SIGNUP_LIMIT)) {
    return { ok: false, message: "Too many attempts. Please try again in an hour." };
  }

  const { email, password, fullName, phone } = parsed.data;
  const target = safeNextPath(typeof next === "string" ? next : null);
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName, phone },
      emailRedirectTo: `${await requestOrigin()}/auth/callback?next=${encodeURIComponent(target)}`,
    },
  });

  if (error) {
    if (error.code === "weak_password") {
      return {
        ok: false,
        message: "Please choose a stronger password.",
        fieldErrors: { password: ["Please choose a stronger password"] },
      };
    }
    // An existing address (when email confirmation is off): answer as if it worked.
    if (error.code === "user_already_exists" || error.code === "email_exists") {
      return { ok: true, checkEmail: true };
    }
    return { ok: false, message: "We couldn't create your account. Please try again." };
  }

  // An already-registered address comes back as a user with no identities and nothing is
  // created, so there is no account to record consent against.
  const user = data.user;
  if (user && (user.identities?.length ?? 0) > 0) {
    await recordConsent(user.id, "granted", "signup");
  }

  // Email confirmation off: already signed in.
  if (data.session) redirect(target);
  return { ok: true, checkEmail: true };
}
