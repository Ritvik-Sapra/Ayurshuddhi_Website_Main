import "server-only";
import type { User } from "@supabase/supabase-js";
import { after, NextResponse } from "next/server";
import { linkGuestBookings } from "@/backend/services/guestBookings";
import { getMemberStatus, isUsable } from "@/backend/services/profile";
import { sendWelcomeEmailOnce } from "@/backend/services/welcomeEmail";
import { createSupabaseServerClient } from "@/backend/supabase/server";
import { RESET_PASSWORD_PATH, safeNextPath } from "@ayurshuddhi/shared/safeNextPath";

/** Supabase stamps `created_at` and `last_sign_in_at` within moments of each other on a first sign-in. */
const FIRST_SIGN_IN_WINDOW_MS = 10_000;

/**
 * True when this sign-in just created the account. The callback runs on every Google log-in, so
 * this keeps the welcome email to new sign-ups; members who joined earlier are not emailed.
 */
function isFirstSignIn(user: User): boolean {
  if (!user.created_at || !user.last_sign_in_at) return false;
  const gap = Math.abs(Date.parse(user.last_sign_in_at) - Date.parse(user.created_at));
  return gap <= FIRST_SIGN_IN_WINDOW_MS; // NaN (unparseable dates) compares false
}

/**
 * GET /auth/callback: swaps the OAuth `code` for a session cookie, then goes to `next` (or
 * finishes the profile first). A brand-new account also gets the welcome email, sent after the
 * redirect so it cannot slow or break it; `sendWelcomeEmailOnce` skips anyone already sent one.
 */
export async function handleAuthCallback(request: Request): Promise<NextResponse> {
  const { searchParams, origin } = new URL(request.url);
  const failure = NextResponse.redirect(new URL("/login?error=auth", origin));

  const code = searchParams.get("code");
  if (!code) return failure;

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return failure;

  const next = safeNextPath(searchParams.get("next"));
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return failure;

  // Google has verified the address: bookings made as a guest with it become this member's.
  await linkGuestBookings();

  if (user.email && isFirstSignIn(user)) {
    const { id, email } = user;
    after(() => sendWelcomeEmailOnce({ userId: id, email, siteUrl: origin }));
  }

  // A password-reset link: let the member set a new password before anything else.
  // Otherwise Google creates the auth user and profiles row at once, without any consent, so the
  // account is only usable once the profile is complete and the current terms are accepted.
  const path =
    next === RESET_PASSWORD_PATH || isUsable(await getMemberStatus(user.id))
      ? next
      : `/signup?complete=1&next=${encodeURIComponent(next)}`;

  const target = new URL(path, origin);
  // Belt and braces: never leave this origin, whatever the path parsed to.
  return NextResponse.redirect(target.origin === origin ? target : new URL("/profile", origin));
}
