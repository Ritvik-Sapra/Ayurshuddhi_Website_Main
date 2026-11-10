import "server-only";
import { cookies } from "next/headers";
import { clearAuthCookiesAtScopes } from "@supabase/ssr";
import { authCookieOptions, env } from "@/backend/env";
import { clearRecoveryGrant } from "@/backend/services/recoveryGrant";
import { createSupabaseServerClient } from "@/backend/supabase/server";
import { withDeadline } from "@ayurshuddhi/shared/deadline";
import { isPkceVerifierCookie } from "@ayurshuddhi/shared/supabaseCookies";

/** Revokes sessions and returns the login destination after clearing this browser's cookies. */
export async function signOut() {
  const jar = await cookies();
  const originalCookies = jar.getAll();
  let acceptCookieWrites = true;
  const supabase = await createSupabaseServerClient((items) => {
    if (acceptCookieWrites) {
      for (const { name, value, options } of items) jar.set(name, value, options);
    }
  });
  await withDeadline(clearRecoveryGrant(), 2_000).catch(() => {});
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
    return "/login?signout=local";
  }
  return "/login";
}
