import "server-only";
import { and, asc, desc, eq, gte, inArray } from "drizzle-orm";
import { db } from "@/backend/db/client";
import { bookingRequests } from "@ayurshuddhi/db/schema";
import { clinicToday } from "@ayurshuddhi/shared/dates";
import { UPCOMING_STATUSES, type MemberBookingRow } from "@ayurshuddhi/shared/memberBookings";

/** Most rows shown in each list; a member rarely has more than a handful. */
const LIST_LIMIT = 20;

const columns = {
  id: bookingRequests.id,
  reference: bookingRequests.reference,
  serviceSlug: bookingRequests.serviceSlug,
  preferredDate: bookingRequests.preferredDate,
  timeWindow: bookingRequests.timeWindow,
  consultationType: bookingRequests.consultationType,
  status: bookingRequests.status,
  notes: bookingRequests.notes,
};

/**
 * The member's own booking requests, split for the profile page: upcoming (open or confirmed, for
 * today or later) and past (marked completed by the clinic). Cancelled requests appear in neither.
 *
 * `userId` must come from a verified `getUser()` / `getCurrentMember()` result: `db` bypasses RLS,
 * so the `user_id` filter below is what keeps one member's rows from another's. The clinic's
 * internal notes column is deliberately not selected.
 */
export async function getMemberBookings(
  userId: string,
): Promise<{ upcoming: MemberBookingRow[]; past: MemberBookingRow[] }> {
  const [upcoming, past] = await Promise.all([
    db
      .select(columns)
      .from(bookingRequests)
      .where(
        and(
          eq(bookingRequests.userId, userId),
          inArray(bookingRequests.status, [...UPCOMING_STATUSES]),
          gte(bookingRequests.preferredDate, clinicToday()),
        ),
      )
      .orderBy(asc(bookingRequests.preferredDate), asc(bookingRequests.createdAt))
      .limit(LIST_LIMIT),
    db
      .select(columns)
      .from(bookingRequests)
      .where(and(eq(bookingRequests.userId, userId), eq(bookingRequests.status, "completed")))
      .orderBy(desc(bookingRequests.preferredDate), desc(bookingRequests.createdAt))
      .limit(LIST_LIMIT),
  ]);
  return { upcoming, past };
}
