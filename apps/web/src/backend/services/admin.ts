import "server-only";
import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/backend/db/client";
import { bookings, profiles, services } from "@ayurshuddhi/db/schema";
import { isoUtc } from "@ayurshuddhi/db/sql";
import { createSupabaseServerClient } from "@/backend/supabase/server";
import { CLINIC_TIME_ZONE } from "@ayurshuddhi/shared/constants";
import type { BookingStatus } from "@ayurshuddhi/shared/memberBookings";

/** Proof that the current request is an admin's. Only `getAdmin()` makes one. */
export type Admin = { readonly id: string; readonly __admin: true };

/**
 * The signed-in admin, or null for everyone else (signed out, patients, practitioners, and
 * deleted profiles). The user comes from the verified `getUser()`, the role from the database:
 * `db` bypasses RLS, so this check is what guards every admin query and action.
 */
export async function getAdmin(): Promise<Admin | null> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  // An address that was never confirmed is "not signed in".
  if (!user?.email_confirmed_at) return null;
  const [row] = await db
    .select({ id: profiles.id })
    .from(profiles)
    .where(and(eq(profiles.id, user.id), eq(profiles.role, "admin"), isNull(profiles.deletedAt)))
    .limit(1);
  return row ? { id: row.id, __admin: true } : null;
}

export type AdminBookingRow = {
  id: string;
  reference: string;
  /** ISO timestamp. */
  startsAt: string;
  serviceName: string;
  patientName: string | null;
  patientPhone: string | null;
  patientEmail: string | null;
  notes: string | null;
  status: BookingStatus;
};

/**
 * Every booking starting on the clinic days `from` to `to` (YYYY-MM-DD, inclusive, clinic time),
 * cancelled ones included, by start time. Takes an `Admin`, so it can only run after the role
 * check. Contact details are the ones snapshotted at booking, with the profile as a fallback.
 */
export async function getAdminBookings(
  _admin: Admin,
  from: string,
  to: string,
): Promise<AdminBookingRow[]> {
  return db
    .select({
      id: bookings.id,
      reference: bookings.reference,
      startsAt: isoUtc(bookings.startsAt),
      serviceName: services.name,
      patientName: sql<string | null>`coalesce(${bookings.patientName}, ${profiles.fullName})`,
      patientPhone: sql<string | null>`coalesce(${bookings.patientPhone}, ${profiles.phone})`,
      patientEmail: sql<string | null>`coalesce(${bookings.patientEmail}, ${profiles.email})`,
      notes: bookings.notes,
      status: bookings.status,
    })
    .from(bookings)
    .innerJoin(services, eq(services.id, bookings.serviceId))
    .leftJoin(profiles, eq(profiles.id, bookings.patientId))
    .where(
      and(
        sql`${bookings.startsAt} >= (${from}::date)::timestamp at time zone ${CLINIC_TIME_ZONE}`,
        sql`${bookings.startsAt} < (${to}::date + 1)::timestamp at time zone ${CLINIC_TIME_ZONE}`,
      ),
    )
    .orderBy(asc(bookings.startsAt), asc(bookings.reference));
}
