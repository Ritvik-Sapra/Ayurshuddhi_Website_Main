import "server-only";
import { and, eq, isNull } from "drizzle-orm";
import { forbidden, redirect } from "next/navigation";
import { cache } from "react";
import { profiles } from "@ayurshuddhi/db/schema";
import { db } from "@/backend/db/client";
import { createSupabaseServerClient } from "@/backend/supabase/server";

export type Admin = { id: string; email: string; firstName: string };

/** Where a signed-in admin proves their authenticator code (or enrolls one). */
export const MFA_PATH = "/mfa";

/**
 * Who is making this request, as far as the admin panel cares. `aal1` is an admin who has not
 * entered an authenticator code in this session yet; only `ok` may read or change anything.
 */
export type AdminState =
  | { status: "signed_out" }
  | { status: "forbidden" }
  | { status: "aal1"; admin: Admin }
  | { status: "ok"; admin: Admin };

/**
 * Signed-in, confirmed, role = admin, and the authenticator assurance level of the session.
 * The user comes from the verified `getUser()`; the level from `getClaims()`, which validates the
 * token (a signed JWT is checked against the project's keys, anything else is re-checked with
 * Supabase), never from a cookie we merely decoded. `db` bypasses RLS, so this is the guard.
 * `cache` makes the layout's and the page's calls share one lookup per request.
 */
export const getAdminState = cache(async (): Promise<AdminState> => {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  // An address that was never confirmed is "not signed in".
  if (!user?.email_confirmed_at) return { status: "signed_out" };

  const [profile] = await db
    .select({ role: profiles.role, email: profiles.email, fullName: profiles.fullName })
    .from(profiles)
    .where(and(eq(profiles.id, user.id), isNull(profiles.deletedAt)))
    .limit(1);
  if (profile?.role !== "admin") return { status: "forbidden" };

  const email = profile.email ?? user.email ?? "";
  const name = profile.fullName?.trim() || email.split("@")[0];
  const admin: Admin = { id: user.id, email, firstName: name.split(/\s+/)[0] ?? name };

  const { data, error } = await supabase.auth.getClaims();
  // Fail closed: a token that cannot be verified is not aal2, and neither is one for another user.
  const verified = !error && data?.claims.sub === user.id && data.claims.aal === "aal2";
  return verified ? { status: "ok", admin } : { status: "aal1", admin };
});

/**
 * The one place that decides who may use an admin page. Call it first in every page and Route
 * Handler (the layout alone is not enough: pages render in parallel with layouts). Signed out →
 * /login; not an admin → the 403 page; an admin without a code entered this session → /mfa.
 */
export async function requireAdmin(): Promise<Admin> {
  const state = await getAdminState();
  if (state.status === "signed_out") redirect("/login");
  if (state.status === "forbidden") forbidden();
  if (state.status === "aal1") redirect(MFA_PATH);
  return state.admin;
}

/**
 * The same check for a Server Action: returns an error instead of redirecting, so the action can
 * answer the form. Call it as the first statement; the admin id it returns is the only actor id
 * an action may use.
 */
export async function requireAdminForAction(): Promise<
  { ok: true; admin: Admin } | { ok: false; error: "signed_out" | "forbidden" | "mfa_required" }
> {
  const state = await getAdminState();
  if (state.status === "ok") return { ok: true, admin: state.admin };
  return {
    ok: false,
    error: state.status === "aal1" ? "mfa_required" : state.status,
  };
}
