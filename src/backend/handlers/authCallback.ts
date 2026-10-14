import "server-only";
import { NextResponse } from "next/server";
import { getMemberStatus, isUsable } from "@/backend/services/profile";
import { createSupabaseServerClient } from "@/backend/supabase/server";
import { RESET_PASSWORD_PATH, safeNextPath } from "@/shared/safeNextPath";

/** GET /auth/callback: swaps the OAuth `code` for a session cookie, then goes to `next` (or finishes the profile first). */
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
