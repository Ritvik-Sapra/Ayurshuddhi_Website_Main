"use server";
import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { endDevSession, startDevSession } from "@/backend/auth/devBypass";
import { createSupabaseServerClient } from "@/backend/supabase/server";

/**
 * Sign-in and sign-out are the only actions that skip requireAdmin(): a signed-out visitor must
 * be able to sign in, and a non-admin must be able to leave the 403 page. Signing in grants
 * nothing; every page still calls requireAdmin().
 */

const credentialsSchema = z.object({
  email: z.email(),
  password: z.string().min(1),
});

export type SignInState = { error: "invalid" | "failed" } | null;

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

  // Only true for the dummy developer login on localhost under `next dev` (see devBypass.ts).
  if (await startDevSession(parsed.data)) redirect("/");

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { error: "failed" };
  redirect("/");
}

/** Starts the Google OAuth redirect; /auth/callback finishes the sign-in. */
export async function signInWithGoogleAction(): Promise<void> {
  const origin = (await headers()).get("origin");
  if (!origin) redirect("/login?error=google");

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${origin}/auth/callback` },
  });
  if (error || !data.url) redirect("/login?error=google");
  redirect(data.url);
}

/** Ends the session (clears the Supabase cookies) and returns to the log-in page. */
export async function signOutAction(): Promise<void> {
  await endDevSession();
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect("/login");
}
