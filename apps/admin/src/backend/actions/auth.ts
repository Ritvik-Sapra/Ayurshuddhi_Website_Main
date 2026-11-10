"use server";
import "server-only";
import { redirect } from "next/navigation";
import { cookies, headers } from "next/headers";
import { clearAuthCookiesAtScopes } from "@supabase/ssr";
import { db } from "@/backend/db/client";
import { checkRateLimit } from "@ayurshuddhi/db/rateLimit";
import { z } from "zod";
import { adminUrl, authCookieOptions, env } from "@/backend/env";
import { withDeadline } from "@ayurshuddhi/shared/deadline";
import { emailField } from "@ayurshuddhi/shared/schemas/email";
import { isPkceVerifierCookie } from "@ayurshuddhi/shared/supabaseCookies";
import { createSupabaseServerClient } from "@/backend/supabase/server";
import { safeAdminNext } from "@/backend/auth/safeNext";
import { verifyBeforeSupabase } from "@/backend/services/turnstile";

/**
 * Sign-in and sign-out are the only actions that skip requireAdmin(): a signed-out visitor must
 * be able to sign in, and a non-admin must be able to leave the 403 page. Signing in grants
 * nothing; every page still calls requireAdmin().
 */

const credentialsSchema = z.object({
  email: emailField,
  password: z.string().min(1),
});

/** Cloudflare Turnstile token from the form. Supabase Auth checks it once its CAPTCHA protection is on. */
const turnstileTokenSchema = z.string().min(1).max(2048);

export type SignInState = {
  error: "invalid" | "failed" | "bot" | "limited" | "unavailable";
} | null;

/** Email and password sign-in. There is no sign-up: admin accounts are created by the owner. */
export async function signInWithPasswordAction(
  _previous: SignInState,
  formData: FormData,
): Promise<SignInState> {
  const parsed = credentialsSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { error: "invalid" };
  // A missing token is a failed bot check, whatever else is wrong.
  const captchaToken = turnstileTokenSchema.safeParse(formData.get("turnstileToken"));
  if (!captchaToken.success) return { error: "bot" };
  // Cloudflare says yes (or Supabase's own CAPTCHA check is on) before any credential is tried.
  if (!(await verifyBeforeSupabase(captchaToken.data))) return { error: "bot" };

  const h = await headers();
  // Vercel overwrites these headers; x-forwarded-for is caller-controlled.
  const ip = h.get("x-real-ip")?.trim() || h.get("x-vercel-forwarded-for")?.trim() || "unknown";
  const limit = await checkRateLimit(
    db,
    "staff-signin",
    [`ip:${ip}`, `email:${parsed.data.email.trim().toLowerCase()}`],
    { max: 10, windowMs: 10 * 60 * 1000 },
  );
  if (limit !== "ok") return { error: limit };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({
    ...parsed.data,
    options: { captchaToken: captchaToken.data },
  });
  if (error) return { error: error.code === "captcha_failed" ? "bot" : "failed" };
  // `next` came from the form: only a safe same-site path, never a sign-in page, is followed.
  redirect(safeAdminNext(formData.get("next")));
}

/** Starts the Google OAuth redirect; /auth/callback finishes the sign-in. */
export async function signInWithGoogleAction(): Promise<void> {
  // The configured URL, never the Origin header: that is the caller's to forge.
  let origin: string;
  try {
    origin = adminUrl();
  } catch {
    redirect("/login?error=google");
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${origin}/auth/callback` },
  });
  if (error || !data.url) redirect("/login?error=google");
  redirect(data.url);
}

/** Revokes all sessions in Supabase and clears this browser’s cookies. */
export async function signOutAction(): Promise<void> {
  const jar = await cookies();
  const originalCookies = jar.getAll();
  let acceptCookieWrites = true;
  const supabase = await createSupabaseServerClient((items) => {
    if (acceptCookieWrites) {
      for (const { name, value, options } of items) jar.set(name, value, options);
    }
  });
  const result = await withDeadline(supabase.auth.signOut({ scope: "global" }), 2_000).catch(
    () => null,
  );
  if (!result || result.error) {
    // A timed-out request may still finish and attempt to write cookies.
    acceptCookieWrites = false;
    await withDeadline(supabase.auth.signOut({ scope: "local" }), 2_000).catch(() => {});
    const storageKey = `sb-${new URL(env.NEXT_PUBLIC_SUPABASE_URL).hostname.split(".")[0]}-auth-token`;
    const allCookies = [...originalCookies, ...jar.getAll()];
    await clearAuthCookiesAtScopes({
      getAll: () => allCookies,
      setAll: (items) => {
        for (const { name, value, options } of items) jar.set(name, value, options);
      },
      storageKey,
      scopes: [{ ...authCookieOptions, path: "/" }],
    });
    for (const { name } of allCookies) {
      if (isPkceVerifierCookie(name, storageKey)) {
        jar.set(name, "", { ...authCookieOptions, path: "/", maxAge: 0 });
      }
    }
    redirect("/login?signout=local");
  }
  redirect("/login");
}
