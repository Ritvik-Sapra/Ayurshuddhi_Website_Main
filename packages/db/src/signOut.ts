import "server-only";
import { clearAuthCookiesAtScopes, type CookieOptions, type SetAllCookies } from "@supabase/ssr";
import { withDeadline } from "../../shared/src/deadline";
import { isPkceVerifierCookie } from "../../shared/src/supabaseCookies";

export type SignOutState = "signed_in" | "revoking" | "signed_out" | "signed_out_fallback";

export function transitionSignOut(
  state: SignOutState,
  event: "revoke" | "revoked" | "fallback",
): SignOutState {
  if (state === "signed_in" && event === "revoke") return "revoking";
  if (state === "revoking" && event === "revoked") return "signed_out";
  if (state === "revoking" && event === "fallback") return "signed_out_fallback";
  throw new Error(`Invalid sign-out transition: ${state} -> ${event}`);
}

type SignOutContext = {
  jar: {
    getAll(): { name: string; value: string }[];
    set(name: string, value: string, options: CookieOptions): unknown;
  };
  createClient: (writeCookies: SetAllCookies) => Promise<{
    auth: { signOut(options: { scope: "global" | "local" }): Promise<{ error: unknown }> };
  }>;
  supabaseUrl: string;
  cookieOptions: CookieOptions;
  clearRecoveryGrant?: () => Promise<void>;
};

/** The web and staff apps share the same bounded revocation and browser-cookie fallback. */
export async function signOut({
  jar,
  createClient,
  supabaseUrl,
  cookieOptions,
  clearRecoveryGrant,
}: SignOutContext): Promise<string> {
  const originalCookies = jar.getAll();
  let state: SignOutState = "signed_in";
  const supabase = await createClient((items) => {
    // A timed-out request may still finish and attempt to write cookies.
    if (state !== "signed_out_fallback") {
      for (const { name, value, options } of items) jar.set(name, value, options);
    }
  });
  if (clearRecoveryGrant) await withDeadline(clearRecoveryGrant(), 2_000).catch(() => {});
  state = transitionSignOut(state, "revoke");
  const result = await withDeadline(supabase.auth.signOut({ scope: "global" }), 2_000).catch(
    () => null,
  );
  state = transitionSignOut(state, !result || result.error ? "fallback" : "revoked");
  if (state === "signed_out_fallback") {
    await withDeadline(supabase.auth.signOut({ scope: "local" }), 2_000).catch(() => {});
    const storageKey = `sb-${new URL(supabaseUrl).hostname.split(".")[0]}-auth-token`;
    const allCookies = [...originalCookies, ...jar.getAll()];
    await clearAuthCookiesAtScopes({
      getAll: () => allCookies,
      setAll: (items) => {
        for (const { name, value, options } of items) jar.set(name, value, options);
      },
      storageKey,
      scopes: [{ ...cookieOptions, path: "/" }],
    });
    for (const { name } of allCookies) {
      if (isPkceVerifierCookie(name, storageKey)) {
        jar.set(name, "", { ...cookieOptions, path: "/", maxAge: 0 });
      }
    }
    return "/login?signout=local";
  }
  return "/login";
}
