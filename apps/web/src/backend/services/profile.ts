import "server-only";
import { cache } from "react";
import type { User } from "@supabase/supabase-js";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/backend/db/client";
import { hasAuthSession } from "@ayurshuddhi/db/authSession";
import { profiles } from "@ayurshuddhi/db/schema";
import { hasActiveConsent } from "@/backend/services/consent";
import { createSupabaseServerClient } from "@/backend/supabase/server";
import { normaliseIndianMobile } from "@ayurshuddhi/shared/schemas/phone";
import type { MemberEligibility } from "@ayurshuddhi/shared/memberEligibility";

export type CurrentMember = {
  id: string;
  email: string | null;
  fullName: string | null;
  phone: string | null;
  avatarUrl: string | null;
  createdAt: string | null;
} & MemberStatus;

/**
 * What a signed-in member may do. An account is usable (can book or contact the clinic) only when
 * both are true. Consent is checked at use, not at sign-up: Google sign-in and direct calls to
 * Supabase sign-up both create accounts without any checkbox.
 */
export type MemberStatus = {
  /** The profiles row has a non-empty full_name and phone. */
  profileComplete: boolean;
  /** The latest consent_logs row grants the current Terms and Privacy versions. */
  hasConsent: boolean;
  eligibility: MemberEligibility;
};

/** Authoritative eligibility decision; profile completion takes precedence over consent. */
export function resolveMemberStatus(profileComplete: boolean, hasConsent: boolean): MemberStatus {
  return {
    profileComplete,
    hasConsent,
    eligibility: !profileComplete
      ? "profile_incomplete"
      : !hasConsent
        ? "consent_required"
        : "usable",
  };
}

export function isUsable(status: MemberStatus): boolean {
  return status.eligibility === "usable";
}

const filled = (value: string | null | undefined): value is string => !!value?.trim();

function profileComplete(row: { fullName: string | null; phone: string | null } | undefined) {
  return filled(row?.fullName) && filled(row?.phone);
}

/**
 * Profile completeness and consent for `userId`.
 * `db` bypasses RLS: pass only an id taken from a verified `auth.getUser()` result.
 */
export async function getMemberStatus(userId: string): Promise<MemberStatus> {
  const [[row], hasConsent] = await Promise.all([
    db
      .select({ fullName: profiles.fullName, phone: profiles.phone })
      .from(profiles)
      .where(and(eq(profiles.id, userId), isNull(profiles.deletedAt)))
      .limit(1),
    hasActiveConsent(userId),
  ]);
  return resolveMemberStatus(profileComplete(row), hasConsent);
}

/** `userId` must come from a verified `auth.getUser()` result (`db` bypasses RLS). */
async function readProfile(userId: string) {
  const [row] = await db
    .select({
      fullName: profiles.fullName,
      email: profiles.email,
      phone: profiles.phone,
      avatarUrl: profiles.avatarUrl,
      createdAt: profiles.createdAt,
      deletedAt: profiles.deletedAt,
    })
    .from(profiles)
    .where(eq(profiles.id, userId))
    .limit(1);
  return row;
}

/** Missing rows can be recreated. A soft-deleted row is a deliberate access denial. */
export async function isDeletedProfile(userId: string): Promise<boolean> {
  return Boolean((await readProfile(userId))?.deletedAt);
}

export const getVerifiedMemberUser = cache(async () => {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email_confirmed_at) return null;
  const { data, error } = await supabase.auth.getClaims();
  if (error || !(await hasAuthSession(db, data?.claims, user.id))) return null;
  return !(await isDeletedProfile(user.id)) ? user : null;
});

function metadataString(metadata: Record<string, unknown>, key: string): string | null {
  const value = metadata[key];
  return typeof value === "string" && value.trim() ? value : null;
}

/**
 * The member's profiles row for a verified auth user, with a missing row recreated and a missing
 * phone filled in from the user's metadata, plus the name and picture the metadata carries (used
 * as fallbacks). `user` must come from a verified `getUser()` / `verifyOtp()` result.
 */
export async function syncProfileFromAuth(user: User) {
  const metadata = user.user_metadata ?? {};
  const fullNameFromAuth =
    metadataString(metadata, "full_name") ?? metadataString(metadata, "name");
  const avatarFromAuth =
    metadataString(metadata, "avatar_url") ?? metadataString(metadata, "picture");
  // Set by the email sign-up form; untrusted metadata, so only a well-formed number is used.
  const metadataPhone = metadataString(metadata, "phone")?.trim();
  const phoneFromAuth = metadataPhone ? normaliseIndianMobile(metadataPhone) : null;
  let row = await readProfile(user.id);

  if (row?.deletedAt) return { row: undefined, fullNameFromAuth, avatarFromAuth };

  if (!row && !user.email_confirmed_at) {
    // Never create a profile for an address nobody has proven they own.
    return { row, fullNameFromAuth, avatarFromAuth };
  }
  if (!row) {
    // The signup trigger normally creates this row; recreate it if it is missing (e.g. deleted).
    await db
      .insert(profiles)
      .values({
        id: user.id,
        email: user.email ?? null,
        fullName: fullNameFromAuth,
        avatarUrl: avatarFromAuth,
        phone: phoneFromAuth,
      })
      .onConflictDoNothing({ target: profiles.id });
    row = await readProfile(user.id);
  } else if (!row.phone?.trim() && phoneFromAuth) {
    // The trigger does not copy the phone from an email sign-up; fill it in once.
    await db
      .update(profiles)
      .set({ phone: phoneFromAuth })
      .where(and(eq(profiles.id, user.id), isNull(profiles.phone), isNull(profiles.deletedAt)));
    row = { ...row, phone: phoneFromAuth };
  }
  return { row: row?.deletedAt ? undefined : row, fullNameFromAuth, avatarFromAuth };
}

/**
 * The signed-in member, or null. The id used to select the row comes only from the verified
 * `getUser()` result here; this function takes no user id from its callers. Name, email and
 * picture fall back to the auth user's metadata; a missing profiles row is recreated from it.
 */
export async function getCurrentMember(): Promise<CurrentMember | null> {
  const user = await getVerifiedMemberUser();
  if (!user) return null;

  const { row, fullNameFromAuth, avatarFromAuth } = await syncProfileFromAuth(user);
  if (!row) return null;

  return {
    id: user.id,
    email: row?.email ?? user.email ?? null,
    fullName: row?.fullName ?? fullNameFromAuth,
    phone: row?.phone ?? null,
    avatarUrl: row?.avatarUrl ?? avatarFromAuth,
    createdAt: row?.createdAt ?? null,
    ...resolveMemberStatus(profileComplete(row), await hasActiveConsent(user.id)),
  };
}
