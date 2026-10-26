import "server-only";
import { and, eq, isNull } from "drizzle-orm";
import { forbidden, redirect } from "next/navigation";
import { cache } from "react";
import { profiles } from "@ayurshuddhi/db/schema";
import { db } from "@/backend/db/client";
import { isMfaRequired } from "@/backend/env";
import { createSupabaseServerClient } from "@/backend/supabase/server";

export type Admin = { id: string; email: string; firstName: string };

/** Where a signed-in admin proves their authenticator code (or enrolls one). */
export const MFA_PATH = "/mfa";

/**
 * Who is making this request, as far as the admin panel cares. `aal1` is an admin who has not
 * entered an authenticator code in this session yet; with two-factor required (the default) only
 * `ok` may read or change anything. With ADMIN_MFA_REQUIRED=0 an admin is `ok` at either level.
 */
export type AdminState =
  | { status: "signed_out" }
  | { status: "forbidden" }
  | { status: "aal1"; admin: Admin }
  | { status: "ok"; admin: Admin };

type AdminSession =
  | { status: "signed_out" }
  | { status: "forbidden" }
  /** `aal2`: whether the session carries an authenticator code; null when not looked up yet. */
  | { status: "admin"; admin: Admin; aal2: boolean | null };

const profileOf = (id: string) =>
  db
    .select({ role: profiles.role, email: profiles.email, fullName: profiles.fullName })
    .from(profiles)
    .where(and(eq(profiles.id, id), isNull(profiles.deletedAt)))
    .limit(1);

type Profile = Awaited<ReturnType<typeof profileOf>>[number];

function asAdmin(
  user: { id: string; email?: string | null },
  profile: Profile | undefined,
): Admin | null {
  if (profile?.role !== "admin") return null;
  const email = profile.email ?? user.email ?? "";
  const name = profile.fullName?.trim() || email.split("@")[0];
  return { id: user.id, email, firstName: name.split(/\s+/)[0] ?? name };
}

/**
 * Whether this session carries an authenticator code (aal2), read with `getClaims()`, which
 * validates the token (a signed JWT is checked against the project's keys, anything else is
 * re-checked with Supabase) instead of trusting a cookie we merely decoded. Fails closed: a token
 * that cannot be verified is not aal2, and neither is one for another user.
 */
export async function hasAal2(userId: string): Promise<boolean> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getClaims();
  return !error && data?.claims.sub === userId && data.claims.aal === "aal2";
}

/**
 * A confirmed, non-deleted admin by the verified `getUser()`. Never throws.
 *
 * "page" (renders): the verified token claims come first (local when the project signs with
 * asymmetric keys), then `getUser()` and the role query run together, the query keyed by the
 * claims' `sub`. `getUser()` stays authoritative: a different id, or an unconfirmed address, is
 * signed out. The claims also say whether a code was entered, so no second lookup is needed.
 * "action" (Server Actions): `getUser()`, then the role query, one after the other; the assurance
 * level is looked up later, only when two-factor is required.
 */
async function loadAdmin(mode: "page" | "action"): Promise<AdminSession> {
  const supabase = await createSupabaseServerClient();

  if (mode === "action") {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    // An address that was never confirmed is "not signed in".
    if (!user?.email_confirmed_at) return { status: "signed_out" };
    const [profile] = await profileOf(user.id);
    const admin = asAdmin(user, profile);
    return admin ? { status: "admin", admin, aal2: null } : { status: "forbidden" };
  }

  const { data: verified, error } = await supabase.auth.getClaims();
  const sub = error ? undefined : verified?.claims.sub;
  if (!sub) return { status: "signed_out" };
  const [
    {
      data: { user },
    },
    [profile],
  ] = await Promise.all([supabase.auth.getUser(), profileOf(sub)]);
  if (!user?.email_confirmed_at || user.id !== sub) return { status: "signed_out" };
  const admin = asAdmin(user, profile);
  return admin
    ? { status: "admin", admin, aal2: verified?.claims.aal === "aal2" }
    : { status: "forbidden" };
}

/** The admin session for a page render (see `loadAdmin`); one lookup per request. */
export const getAdminSession = cache(() => loadAdmin("page"));
const getActionSession = cache(() => loadAdmin("action"));

/** The gate applied to a session: with two-factor required (the default) only aal2 is `ok`. */
async function stateOf(session: AdminSession): Promise<AdminState> {
  if (session.status !== "admin") return session;
  // Two-factor switched off: every other check above still ran.
  if (!isMfaRequired()) return { status: "ok", admin: session.admin };
  const aal2 = session.aal2 ?? (await hasAal2(session.admin.id));
  return aal2 ? { status: "ok", admin: session.admin } : { status: "aal1", admin: session.admin };
}

/** Signed-in, confirmed, role = admin, and (unless ADMIN_MFA_REQUIRED=0) aal2. `db` bypasses RLS, so this is the guard. */
export const getAdminState = cache(async () => stateOf(await getAdminSession()));
const getActionState = cache(async () => stateOf(await getActionSession()));

/** The session as a Server Action sees it (sequential checks): for the authenticator actions. */
export const getAdminSessionForAction = getActionSession;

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
  const state = await getActionState();
  if (state.status === "ok") return { ok: true, admin: state.admin };
  return {
    ok: false,
    error: state.status === "aal1" ? "mfa_required" : state.status,
  };
}
