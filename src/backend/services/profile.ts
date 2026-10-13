import "server-only";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/backend/db/client";
import { dbErrorCode } from "@/backend/db/errors";
import { profiles } from "@/backend/db/schema";
import { createSupabaseServerClient } from "@/backend/supabase/server";
import { phonePattern } from "@/shared/schemas/phone";

export type CurrentMember = {
  id: string;
  email: string | null;
  fullName: string | null;
  phone: string | null;
  avatarUrl: string | null;
  createdAt: string | null;
  /** See `isComplete`: name, phone and accepted terms. */
  isComplete: boolean;
};

const filled = (value: string | null | undefined): value is string => !!value?.trim();

type CompletenessFields = {
  fullName: string | null;
  phone: string | null;
  termsAcceptedAt: string | null;
};

/**
 * An account is complete when its profiles row has a non-empty full_name and phone AND the member
 * has agreed to the Terms of Service and Privacy Policy (terms_accepted_at is set). Google
 * sign-ups never see the sign-up checkbox, so they agree on the complete-profile step.
 */
export function isComplete(row: CompletenessFields | undefined): boolean {
  return filled(row?.fullName) && filled(row?.phone) && !!row?.termsAcceptedAt;
}

/**
 * Whether the account for `userId` is complete (see `isComplete`).
 * `db` bypasses RLS: pass only an id taken from a verified `auth.getUser()` result.
 */
export async function isProfileComplete(userId: string): Promise<boolean> {
  const [row] = await db
    .select({
      fullName: profiles.fullName,
      phone: profiles.phone,
      termsAcceptedAt: profiles.termsAcceptedAt,
    })
    .from(profiles)
    .where(eq(profiles.id, userId))
    .limit(1);
  return isComplete(row);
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
      termsAcceptedAt: profiles.termsAcceptedAt,
    })
    .from(profiles)
    .where(eq(profiles.id, userId))
    .limit(1);
  return row;
}

/** An ISO timestamp from metadata, or null if it is missing or not a date. */
function validTimestamp(value: string | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function metadataString(metadata: Record<string, unknown>, key: string): string | null {
  const value = metadata[key];
  return typeof value === "string" && value.trim() ? value : null;
}

/**
 * The signed-in member, or null. The id used to select the row comes only from the verified
 * `getUser()` result here; this function takes no user id from its callers. Name, email and
 * picture fall back to the auth user's metadata; a missing profiles row is recreated from it.
 */
export async function getCurrentMember(): Promise<CurrentMember | null> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const metadata = user.user_metadata ?? {};
  const fullNameFromAuth =
    metadataString(metadata, "full_name") ?? metadataString(metadata, "name");
  const avatarFromAuth =
    metadataString(metadata, "avatar_url") ?? metadataString(metadata, "picture");
  // Set by the email sign-up form; untrusted metadata, so only a well-formed number is used.
  const metadataPhone = metadataString(metadata, "phone")?.trim();
  const phoneFromAuth = metadataPhone && phonePattern.test(metadataPhone) ? metadataPhone : null;
  // Set by the email sign-up form when its required terms checkbox was ticked.
  const termsFromAuth = validTimestamp(metadataString(metadata, "terms_accepted_at"));

  let row = await readProfile(user.id);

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
        termsAcceptedAt: termsFromAuth,
      })
      .onConflictDoNothing({ target: profiles.id });
    row = await readProfile(user.id);
  } else {
    // The trigger copies neither the phone nor the terms acceptance from an email sign-up; fill
    // each in once, only where the row has none.
    if (!row.phone?.trim() && phoneFromAuth) {
      await db
        .update(profiles)
        .set({ phone: phoneFromAuth })
        .where(and(eq(profiles.id, user.id), isNull(profiles.phone)));
      row = { ...row, phone: phoneFromAuth };
    }
    if (!row.termsAcceptedAt && termsFromAuth) {
      await db
        .update(profiles)
        .set({ termsAcceptedAt: termsFromAuth })
        .where(and(eq(profiles.id, user.id), isNull(profiles.termsAcceptedAt)));
      row = { ...row, termsAcceptedAt: termsFromAuth };
    }
  }

  return {
    id: user.id,
    email: row?.email ?? user.email ?? null,
    fullName: row?.fullName ?? fullNameFromAuth,
    phone: row?.phone ?? null,
    avatarUrl: row?.avatarUrl ?? avatarFromAuth,
    createdAt: row?.createdAt ?? null,
    isComplete: isComplete(row),
  };
}

export type BookingPrefill = {
  email: string | null;
  fullName: string | null;
  phone: string | null;
  /** False when the member has not agreed to the terms yet; null if the profile could not be read. */
  termsAccepted: boolean | null;
};

/**
 * Prefill for the /book form, or null when signed out. Read-only: the booking handler creates or
 * fills the profiles row on submit. If the profile cannot be read, the form still renders with
 * the account's own name and email.
 */
export async function getBookingPrefill(): Promise<BookingPrefill | null> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const metadata = user.user_metadata ?? {};
  let row: Awaited<ReturnType<typeof readProfile>> | undefined;
  let readFailed = false;
  try {
    row = await readProfile(user.id);
  } catch (error) {
    readFailed = true;
    console.error("[book] profile read failed:", dbErrorCode(error) ?? "unknown");
  }
  return {
    email: user.email ?? row?.email ?? null,
    fullName:
      row?.fullName || metadataString(metadata, "full_name") || metadataString(metadata, "name"),
    phone: row?.phone || metadataString(metadata, "phone"),
    termsAccepted: readFailed ? null : !!row?.termsAcceptedAt,
  };
}
