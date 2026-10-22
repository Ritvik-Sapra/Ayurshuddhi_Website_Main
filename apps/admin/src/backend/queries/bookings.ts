import "server-only";
import { and, asc, count, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import { bookings, practitioners, profiles, services } from "@ayurshuddhi/db/schema";
import { BOOKING_STATUSES } from "@ayurshuddhi/shared/memberBookings";
import { db } from "@/backend/db/client";
import {
  PAGE_SIZE,
  daysFromToday,
  isoUtc,
  likePattern,
  patientEmail,
  patientName,
  patientPhone,
  todayStart,
} from "@/backend/queries/sql";

export const BOOKING_WHEN = ["upcoming", "today", "past", "all"] as const;

/** The /bookings search params. Anything invalid falls back to its default instead of erroring. */
export const bookingFiltersSchema = z.object({
  when: z.enum(BOOKING_WHEN).catch("upcoming"),
  status: z.enum(BOOKING_STATUSES).optional().catch(undefined),
  q: z.string().trim().max(100).catch(""),
  page: z.coerce.number().int().min(1).max(10_000).catch(1),
});
export type BookingFilters = z.infer<typeof bookingFiltersSchema>;

/** The time-period tabs as SQL conditions on the visit's start. */
const timing = {
  upcoming: sql`${bookings.startsAt} >= now()`,
  today: sql`${bookings.startsAt} >= ${todayStart} and ${bookings.startsAt} < ${daysFromToday(1)}`,
  past: sql`${bookings.startsAt} < now()`,
};

/** Status chip and text search; the time-period tab is added separately. */
function filterFor({ status, q }: Pick<BookingFilters, "status" | "q">): SQL | undefined {
  let search: SQL | undefined;
  if (q) {
    const like = likePattern(q);
    // "98765 43210" or "+91 98765" should still find a stored 9876543210 (or "+91 98765 43210"):
    // for number-like searches also compare the digits alone.
    const digits = /^[\d\s+()-]+$/.test(q) ? q.replace(/\D/g, "") : "";
    search = or(
      ilike(patientName, like),
      ilike(patientEmail, like),
      ilike(patientPhone, like),
      digits.length >= 3
        ? sql`regexp_replace(${patientPhone}, '[^0-9]', '', 'g') like ${`%${digits}%`}`
        : undefined,
      ilike(bookings.reference, like),
    );
  }
  return and(status ? eq(bookings.status, status) : undefined, search);
}

/** One page of bookings, plus how many match in all. */
export async function listBookings(filters: BookingFilters) {
  const where = and(filters.when === "all" ? undefined : timing[filters.when], filterFor(filters));
  const order = filters.when === "upcoming" || filters.when === "today" ? asc : desc;

  const [rows, [total]] = await Promise.all([
    db
      .select({
        id: bookings.id,
        reference: bookings.reference,
        startsAt: isoUtc(bookings.startsAt),
        endsAt: isoUtc(bookings.endsAt),
        createdAt: isoUtc(bookings.createdAt),
        status: bookings.status,
        paymentMode: bookings.paymentMode,
        serviceName: services.name,
        practitionerName: practitioners.name,
        patientName,
        patientPhone,
        patientEmail,
      })
      .from(bookings)
      .innerJoin(services, eq(bookings.serviceId, services.id))
      .innerJoin(practitioners, eq(bookings.practitionerId, practitioners.id))
      .leftJoin(profiles, eq(bookings.patientId, profiles.id))
      .where(where)
      .orderBy(order(bookings.startsAt), asc(bookings.id))
      .limit(PAGE_SIZE)
      .offset((filters.page - 1) * PAGE_SIZE),
    db
      .select({ value: count() })
      .from(bookings)
      .leftJoin(profiles, eq(bookings.patientId, profiles.id))
      .where(where),
  ]);
  return { rows, total: total?.value ?? 0 };
}

/** How many bookings each time-period tab holds, for the current status chip and search. */
export async function countBookingsByWhen(filters: Pick<BookingFilters, "status" | "q">) {
  const [row] = await db
    .select({
      upcoming: sql<number>`count(*) filter (where ${timing.upcoming})`.mapWith(Number),
      today: sql<number>`count(*) filter (where ${timing.today})`.mapWith(Number),
      past: sql<number>`count(*) filter (where ${timing.past})`.mapWith(Number),
      all: count(),
    })
    .from(bookings)
    .leftJoin(profiles, eq(bookings.patientId, profiles.id))
    .where(filterFor(filters));
  return row ?? { upcoming: 0, today: 0, past: 0, all: 0 };
}

/** Everything the detail page shows for one booking, or null when the id matches nothing. */
export async function getBooking(id: string) {
  const [row] = await db
    .select({
      id: bookings.id,
      reference: bookings.reference,
      startsAt: isoUtc(bookings.startsAt),
      endsAt: isoUtc(bookings.endsAt),
      createdAt: isoUtc(bookings.createdAt),
      consentAt: isoUtc(bookings.consentAt),
      cancelledAt: isoUtc(bookings.cancelledAt),
      cancelReason: bookings.cancelReason,
      status: bookings.status,
      consultationType: bookings.consultationType,
      paymentMode: bookings.paymentMode,
      pricePaise: bookings.pricePaise,
      notes: bookings.notes,
      serviceName: services.name,
      practitionerName: practitioners.name,
      hasAccount: sql<boolean>`${bookings.patientId} is not null`,
      patientName,
      patientPhone,
      patientEmail,
    })
    .from(bookings)
    .innerJoin(services, eq(bookings.serviceId, services.id))
    .innerJoin(practitioners, eq(bookings.practitionerId, practitioners.id))
    .leftJoin(profiles, eq(bookings.patientId, profiles.id))
    .where(eq(bookings.id, id))
    .limit(1);
  return row ?? null;
}
