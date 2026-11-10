import "server-only";
import { createServerClient, type SetAllCookies } from "@supabase/ssr";
import { cookies } from "next/headers";
import { authCookieOptions, env } from "@/backend/env";

/**
 * Supabase client bound to the request's cookies, for Server Components, Server Actions and
 * Route Handlers. Identify the user with `supabase.auth.getUser()` only: it re-validates the
 * token with Supabase, whereas `getSession()` trusts the cookie and must never be used here.
 */
export async function createSupabaseServerClient(writeCookies?: SetAllCookies) {
  const cookieStore = await cookies();
  return createServerClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookieOptions: authCookieOptions,
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll:
        writeCookies ??
        ((cookiesToSet) => {
          try {
            for (const { name, value, options } of cookiesToSet) {
              cookieStore.set(name, value, options);
            }
          } catch {
            // Called from a Server Component, which cannot write cookies; the proxy refreshes them.
          }
        }),
    },
  });
}
