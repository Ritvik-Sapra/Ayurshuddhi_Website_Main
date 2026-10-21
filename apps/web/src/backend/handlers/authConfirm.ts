import "server-only";
import type { EmailOtpType } from "@supabase/supabase-js";
import { after, NextResponse } from "next/server";
import { linkGuestBookings } from "@/backend/services/guestBookings";
import { getMemberStatus, isUsable } from "@/backend/services/profile";
import { acceptSignUpConsent } from "@/backend/services/signupConsent";
import { sendWelcomeEmailOnce } from "@/backend/services/welcomeEmail";
import { createSupabaseServerClient } from "@/backend/supabase/server";
import { RESET_PASSWORD_PATH, safeNextPath } from "@ayurshuddhi/shared/safeNextPath";

/** The only `type` values accepted from a confirmation link. */
const EMAIL_OTP_TYPES: readonly EmailOtpType[] = [
  "email",
  "signup",
  "recovery",
  "invite",
  "magiclink",
  "email_change",
];

function isEmailOtpType(value: string | null): value is EmailOtpType {
  return value !== null && (EMAIL_OTP_TYPES as readonly string[]).includes(value);
}

/** The link types that confirm a new email/password account: they record consent and earn a welcome email. */
const SIGNUP_OTP_TYPES: readonly EmailOtpType[] = ["signup", "email"];

/**
 * True when the member just signed in by the link may not use the site yet. A password-reset
 * landing is exempt. If their status cannot be read, err on the side of the complete-profile page,
 * which re-checks and passes them straight on when everything is fine.
 */
async function needsCompleteProfile(next: string): Promise<boolean> {
  if (next === RESET_PASSWORD_PATH) return false;
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    return !user || !isUsable(await getMemberStatus(user.id));
  } catch {
    return true;
  }
}

/**
 * GET /auth/confirm?token_hash=…&type=…&next=…: the link in Supabase's confirmation emails
 * (sent through our SMTP provider). Verifies the one-time token, which signs the member in, then
 * goes to `next` (a same-site path; /profile by default, like /auth/callback), or first to the
 * complete-profile step if consent is still missing. Confirming a new email sign-up records the
 * agreement made on the sign-up form, so those members go straight in, and also sends a welcome
 * email after the redirect so it cannot slow or break it. Any problem sends the member to the
 * log-in page, which offers to send a new link. The token is never logged.
 */
export async function handleAuthConfirm(request: Request): Promise<NextResponse> {
  const { searchParams, origin } = new URL(request.url);
  const failure = NextResponse.redirect(new URL("/login?error=confirmation_failed", origin));

  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type");
  if (!tokenHash || !isEmailOtpType(type)) return failure;

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
  if (error) return failure;

  // The link proved the address: bookings made as a guest with it become this member's.
  await linkGuestBookings();

  const confirmed = data.user;
  if (confirmed && SIGNUP_OTP_TYPES.includes(type)) {
    // The address is proven, so the agreement made on the sign-up form can now be recorded.
    await acceptSignUpConsent(confirmed);
    if (confirmed.email) {
      const { id, email } = confirmed;
      after(() => sendWelcomeEmailOnce({ userId: id, email, siteUrl: origin }));
    }
  }

  // A recovery link should land on the new-password page unless the link says otherwise.
  const fallback = type === "recovery" ? RESET_PASSWORD_PATH : undefined;
  const next = searchParams.has("next")
    ? safeNextPath(searchParams.get("next"))
    : (fallback ?? safeNextPath(null));

  // The email is now proven, so this is the first moment an account may be treated as real. Like
  // /auth/callback, send a member who still cannot book or contact the clinic (no consent on
  // record, e.g. the terms changed since they signed up) to the one step that records it. Nothing
  // was written for them at sign-up.
  const path = (await needsCompleteProfile(next))
    ? `/signup?complete=1&next=${encodeURIComponent(next)}`
    : next;

  const target = new URL(path, origin);
  // Belt and braces: never leave this origin, whatever the path parsed to.
  return NextResponse.redirect(target.origin === origin ? target : new URL("/profile", origin));
}
