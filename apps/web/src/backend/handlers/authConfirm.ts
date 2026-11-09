import "server-only";
import type { SetAllCookies } from "@supabase/ssr";
import type { EmailOtpType } from "@supabase/supabase-js";
import { after, NextResponse } from "next/server";
import { getMemberStatus, isDeletedProfile, isUsable } from "@/backend/services/profile";
import { issueRecoveryGrant } from "@/backend/services/recoveryGrant";
import { acceptSignUpConsent } from "@/backend/services/signupConsent";
import { sendWelcomeEmailOnce } from "@/backend/services/welcomeEmail";
import { createSupabaseServerClient } from "@/backend/supabase/server";
import { RESET_PASSWORD_PATH, safeNextPath } from "@ayurshuddhi/shared/safeNextPath";
import { siteUrl } from "@/shared/publicEnv";

const types: readonly EmailOtpType[] = [
  "email",
  "signup",
  "recovery",
  "invite",
  "magiclink",
  "email_change",
];
const noStore = { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" };
const failure = (url: URL) =>
  NextResponse.redirect(
    new URL(
      url.searchParams.get("type") === "recovery"
        ? "/forgot-password?error=expired"
        : "/login?error=confirmation_failed",
      url,
    ),
    { status: 303, headers: noStore },
  );

function link(url: URL) {
  const type = types.find((value) => value === url.searchParams.get("type"));
  const token = url.searchParams.get("token_hash");
  return type && token && token.length <= 2048 ? { type, token } : null;
}

/** Email clients and cross-site navigations must not consume an OTP or sign a browser in. */
export function showAuthConfirmation(request: Request) {
  const url = new URL(request.url);
  if (!link(url)) return failure(url);
  return new Response(
    '<!doctype html><html lang="en"><meta charset="utf-8"><title>Confirm your link</title>' +
      "<main><h1>Confirm your link</h1><p>Continue if you requested this email.</p>" +
      '<form method="post"><button type="submit">Continue</button></form></main></html>',
    {
      headers: {
        ...noStore,
        "Content-Type": "text/html; charset=utf-8",
        "Content-Security-Policy": "default-src 'none'; form-action 'self'; frame-ancestors 'none'",
      },
    },
  );
}

export async function handleAuthConfirm(request: Request): Promise<NextResponse> {
  const url = new URL(request.url);
  if (request.headers.get("origin") !== url.origin) {
    return new NextResponse(null, { status: 403, headers: noStore });
  }
  const input = link(url);
  if (!input) return failure(url);
  const { type, token } = input;
  const current = await createSupabaseServerClient();
  const {
    data: { user: existing },
  } = await current.auth.getUser();

  // Stage the OTP session until its identity is known. An email link cannot replace another account.
  let sessionCookies: Parameters<SetAllCookies>[0] = [];
  const supabase = await createSupabaseServerClient((changes) => {
    sessionCookies = changes;
  });
  const {
    data: { user },
    error,
  } = await supabase.auth.verifyOtp({ type, token_hash: token });
  if (
    error ||
    !user ||
    (existing && existing.id !== user.id) ||
    (await isDeletedProfile(user.id))
  ) {
    return failure(url);
  }

  if (type === "recovery") {
    try {
      await issueRecoveryGrant(user.id);
    } catch {
      return failure(url);
    }
  }
  if (type === "signup" || type === "email") {
    await acceptSignUpConsent(user);
    if (user.email) {
      const { id, email } = user;
      after(() => sendWelcomeEmailOnce({ userId: id, email, siteUrl }));
    }
  }

  const next =
    type === "recovery" ? RESET_PASSWORD_PATH : safeNextPath(url.searchParams.get("next"));
  let path = next;
  if (type !== "recovery") {
    const usable = await getMemberStatus(user.id)
      .then(isUsable)
      .catch(() => false);
    if (!usable) path = `/signup?complete=1&next=${encodeURIComponent(next)}`;
  }
  const target = new URL(path, url);
  const response = NextResponse.redirect(
    target.origin === url.origin ? target : new URL("/profile", url),
    { status: 303, headers: noStore },
  );
  for (const { name, value, options } of sessionCookies) response.cookies.set(name, value, options);
  return response;
}
