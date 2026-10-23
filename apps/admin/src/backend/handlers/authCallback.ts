import "server-only";
import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/backend/supabase/server";
import { safeNextPath } from "@ayurshuddhi/shared/safeNextPath";

/**
 * GET /auth/callback: swaps the OAuth `code` for a session cookie, then goes to `next` (a safe
 * same-site path, "/" by default). Public by nature; the pages behind it call requireAdmin().
 */
export async function handleAuthCallback(request: Request): Promise<NextResponse> {
  const { searchParams, origin } = new URL(request.url);
  const failure = NextResponse.redirect(new URL("/login?error=auth", origin));

  const code = searchParams.get("code");
  if (!code) return failure;

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return failure;

  const target = new URL(safeNextPath(searchParams.get("next") ?? "/"), origin);
  // Belt and braces: never leave this origin, whatever the path parsed to.
  return NextResponse.redirect(target.origin === origin ? target : new URL("/", origin));
}
