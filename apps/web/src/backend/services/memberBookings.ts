import "server-only";
import { and, asc, desc, eq, gte, inArray, lt, or, sql } from "drizzle-orm";
import { db } from "@/backend/db/client";
import { bookings, services } from "@ayurshuddhi/db/schema";
import { isoUtc } from "@ayurshuddhi/db/sql";
import {
  PAST_STATUSES,
  UPCOMING_STATUSES,
  type MemberBookingRow,
} from "@ayurshuddhi/shared/memberBookings";

/** Most rows shown in each list; a member rarely has more than a handful. */
const LIST_LIMIT = 20;

const columns = {
  id: bookings.id,
  reference: bookings.reference,
  serviceName: services.name,
  startsAt: isoUtc(bookings.startsAt),
  endsAt: isoUtc(bookings.endsAt),
  status: bookings.status,
  notes: bookings.notes,
};

/**
 * The member's own bookings, split for the profile page: upcoming (confirmed, not yet started)
 * and past (completed or no-show, or confirmed and already started). Cancelled bookings appear in
 * neither. Guest bookings show up here once linked to the account (see linkGuestBookings).
 *
 * `userId` must come from a verified `getUser()` / `getCurrentMember()` result: `db` bypasses RLS,
 * so the `patient_id` filter below is what keeps one member's rows from another's. The contact
 * details snapshotted at booking are deliberately not selected.
 */
export async function getMemberBookings(
  userId: string,
): Promise<{ upcoming: MemberBookingRow[]; past: MemberBookingRow[] }> {
  const now = sql`now()`;
  const [upcoming, past] = await Promise.all([
    db
      .select(columns)
      .from(bookings)
      .innerJoin(services, eq(services.id, bookings.serviceId))
      .where(
        and(
          eq(bookings.patientId, userId),
          inArray(bookings.status, [...UPCOMING_STATUSES]),
          gte(bookings.startsAt, now),
        ),
      )
      .orderBy(asc(bookings.startsAt))
      .limit(LIST_LIMIT),
    db
      .select(columns)
      .from(bookings)
      .innerJoin(services, eq(services.id, bookings.serviceId))
      .where(
        and(
          eq(bookings.patientId, userId),
          inArray(bookings.status, [...PAST_STATUSES]),
          or(lt(bookings.startsAt, now), inArray(bookings.status, ["completed", "no_show"])),
        ),
      )
      .orderBy(desc(bookings.startsAt))
      .limit(LIST_LIMIT),
  ]);
  return { upcoming, past };
}
