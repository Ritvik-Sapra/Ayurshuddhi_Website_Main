import "server-only";
import { and, desc, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { db } from "@/backend/db/client";
import { dbErrorCode } from "@ayurshuddhi/db/errors";
import { bookings, profiles } from "@ayurshuddhi/db/schema";
import { syncProfileFromAuth } from "@/backend/services/profile";
import { createSupabaseServerClient } from "@/backend/supabase/server";

/** Guest bookings for this address: not yet linked to anyone. Never matched on phone. */
const unlinkedFor = (email: string) =>
  and(isNull(bookings.patientId), sql`lower(${bookings.patientEmail}) = lower(${email})`);

/**
 * Gives a newly verified member the bookings they made as a guest with the same email address,
 * then fills an empty name or phone on their profile from the most recent of their bookings.
 *
 * Runs only for the user `getUser()` returns, and only once Supabase has confirmed their email
 * (`email_confirmed_at`): owning the address is what proves the guest bookings are theirs.
 * Idempotent: a second run finds nothing unlinked and changes nothing. Never throws, so it cannot
 * break the sign-in that calls it.
 *
 * The profiles row itself comes from the on_auth_user_created / on_auth_user_confirmed triggers
 * (docs/sql/profile-on-confirm.sql); this only recreates it, through the usual self-heal, if it
 * has gone missing, because bookings.patient_id references it.
 */
export async function linkGuestBookings(): Promise<void> {
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user?.email || !user.email_confirmed_at) return;
    const { id, email } = user;

    const [pending] = await db
      .select({ id: bookings.id })
      .from(bookings)
      .where(unlinkedFor(email))
      .limit(1);
    if (!pending) return;

    await syncProfileFromAuth(user);
    await db.transaction(async (tx) => {
      const linked = await tx
        .update(bookings)
        .set({ patientId: id })
        .where(unlinkedFor(email))
        .returning({ id: bookings.id });
      if (linked.length === 0) return;

      const [latest] = await tx
        .select({ name: bookings.patientName, phone: bookings.patientPhone })
        .from(bookings)
        .where(and(eq(bookings.patientId, id), isNotNull(bookings.patientName)))
        .orderBy(desc(bookings.createdAt))
        .limit(1);
      if (!latest) return;

      // Only fields the member has not filled in themselves.
      await tx
        .update(profiles)
        .set({
          fullName: sql`case when btrim(coalesce(${profiles.fullName}, '')) = '' then ${latest.name} else ${profiles.fullName} end`,
          phone: sql`case when btrim(coalesce(${profiles.phone}, '')) = '' then ${latest.phone} else ${profiles.phone} end`,
        })
        .where(eq(profiles.id, id));
    });
  } catch (error) {
    // Code only: never the email or the query parameters.
    console.error("[link-guest-bookings] failed:", dbErrorCode(error) ?? "unknown");
  }
}
