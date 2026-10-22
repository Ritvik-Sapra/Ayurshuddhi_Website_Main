import "server-only";
import { and, eq, isNull } from "drizzle-orm";
import { forbidden, redirect } from "next/navigation";
import { cache } from "react";
import { profiles } from "@ayurshuddhi/db/schema";
import { db } from "@/backend/db/client";
import { DEV_ADMIN, hasDevSession } from "@/backend/auth/devBypass";
import { createSupabaseServerClient } from "@/backend/supabase/server";

export type Admin = { id: string; email: string; firstName: string };

/**
 * The one place that decides who is an admin. Call it first in every page, Server Action and
 * Route Handler (the layout alone is not enough: pages render in parallel with layouts).
 *
 * The user comes from the verified `getUser()`, never from a cookie, header or search param, and
 * the role from the database row of that user. `db` bypasses RLS, so this check is the guard.
 * Signed out → /login. Anyone else, including deleted profiles → the 403 page.
 * `cache` makes the layout's and the page's calls share one lookup per request.
 */
export const requireAdmin = cache(async (): Promise<Admin> => {
  // Local preview only: the dummy developer session (all three gates, see devBypass.ts).
  if (await hasDevSession()) return DEV_ADMIN;

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [profile] = await db
    .select({ role: profiles.role, email: profiles.email, fullName: profiles.fullName })
    .from(profiles)
    .where(and(eq(profiles.id, user.id), isNull(profiles.deletedAt)))
    .limit(1);
  if (profile?.role !== "admin") forbidden();

  const email = profile.email ?? user.email ?? "";
  const name = profile.fullName?.trim() || email.split("@")[0];
  return { id: user.id, email, firstName: name.split(/\s+/)[0] ?? name };
});
