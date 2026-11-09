import "server-only";
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { authUnavailable } from "@/backend/auth/authUnavailable";
import { isPublicPath } from "@/backend/auth/publicPaths";
import { safeAdminNext } from "@/backend/auth/safeNext";
import { authCookieOptions, env } from "@/backend/env";
import { TIMEOUTS, withTimeout } from "@/backend/timeout";

/** A redirect to /login, carrying a safe `next` when the visitor was after somewhere other than "/". */
function loginRedirect(request: NextRequest, error?: "unavailable"): NextResponse {
  const url = new URL("/login", request.url);
  const next = safeAdminNext(request.nextUrl.pathname + request.nextUrl.search);
  if (next !== "/") url.searchParams.set("next", next);
  if (error) url.searchParams.set("error", error);
  return NextResponse.redirect(url);
}

/**
 * The gate in front of every page. No Supabase cookie and a protected path: straight to /login,
 * with no network call at all. With a cookie: the token is verified (locally when the project
 * signs with asymmetric keys, with one call to Supabase Auth otherwise) and refreshed when it is
 * close to expiry, with the new cookies on the response. A session that cannot be verified (a
 * refresh token for a deleted user, a revoked one) has its cookies cleared and goes to /login;
 * an Auth service that does not answer within 5 s goes to /login?error=unavailable. Never waits
 * longer than that, so the request always finishes. Not an access check: requireAdmin() decides
 * who gets in, with getUser().
 */
export async function updateSession(request: NextRequest): Promise<NextResponse> {
  const { pathname } = request.nextUrl;
  let response = NextResponse.next({ request });
  const hasSession = request.cookies.getAll().some(({ name }) => name.startsWith("sb-"));
  if (!hasSession) return isPublicPath(pathname) ? response : loginRedirect(request);

  const supabase = createServerClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookieOptions: authCookieOptions,
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (cookiesToSet, headers) => {
          for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
          for (const [key, value] of Object.entries(headers)) response.headers.set(key, value);
        },
      },
    },
  );

  let verdict: "ok" | "signed_out" | "unavailable";
  try {
    const { data, error } = await withTimeout(
      supabase.auth.getClaims(),
      TIMEOUTS.auth,
      "proxy getClaims",
    );
    verdict = authUnavailable(error)
      ? "unavailable"
      : !error && data?.claims.sub
        ? "ok"
        : "signed_out";
  } catch (error) {
    console.error(`[proxy] unavailable ${error instanceof Error ? error.name : "unknown"}`);
    verdict = "unavailable";
  }
  if (verdict === "ok" || isPublicPath(pathname)) return response;

  const redirect = loginRedirect(request, verdict === "unavailable" ? "unavailable" : undefined);
  // The cleared (or refreshed) session cookies travel with the redirect.
  for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
  return redirect;
}
