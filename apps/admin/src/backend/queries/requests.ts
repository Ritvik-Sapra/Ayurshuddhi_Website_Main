import "server-only";
import { and, count, desc, eq, ilike, inArray, or, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import { bookingRequests, services } from "@ayurshuddhi/db/schema";
import { db } from "@/backend/db/client";
import { PAGE_SIZE, isoUtc, likePattern } from "@/backend/queries/sql";

/**
 * Requests for a visit (`booking_requests`): the clinic calls or emails to confirm a time.
 * Groups of `status`: open = new + contacted, confirmed, closed = completed + cancelled.
 */
export const REQUEST_GROUPS = ["open", "confirmed", "closed", "all"] as const;

const GROUP_STATUSES = {
  open: ["new", "contacted"],
  confirmed: ["confirmed"],
  closed: ["completed", "cancelled"],
} as const;

/** The /requests search params. Anything invalid falls back to its default instead of erroring. */
export const requestFiltersSchema = z.object({
  group: z.enum(REQUEST_GROUPS).catch("open"),
  q: z.string().trim().max(100).catch(""),
  page: z.coerce.number().int().min(1).max(10_000).catch(1),
});
export type RequestFilters = z.infer<typeof requestFiltersSchema>;

const inGroup = (group: keyof typeof GROUP_STATUSES) =>
  inArray(bookingRequests.status, [...GROUP_STATUSES[group]]);

function searchFor(q: string): SQL | undefined {
  if (!q) return undefined;
  const like = likePattern(q);
  // Number-like searches also compare digits only, so "98765 43210" finds "+919876543210".
  const digits = /^[\d\s+()-]+$/.test(q) ? q.replace(/\D/g, "") : "";
  return or(
    ilike(bookingRequests.contactName, like),
    ilike(bookingRequests.contactEmail, like),
    ilike(bookingRequests.contactPhone, like),
    digits.length >= 3
      ? sql`regexp_replace(${bookingRequests.contactPhone}, '[^0-9]', '', 'g') like ${`%${digits}%`}`
      : undefined,
    ilike(bookingRequests.reference, like),
  );
}

/** One page of requests, newest first, plus how many match in all. */
export async function listRequests({ group, q, page }: RequestFilters) {
  const where = and(group === "all" ? undefined : inGroup(group), searchFor(q));
  const [rows, [total]] = await Promise.all([
    db
      .select({
        id: bookingRequests.id,
        reference: bookingRequests.reference,
        createdAt: isoUtc(bookingRequests.createdAt),
        status: bookingRequests.status,
        preferredDate: bookingRequests.preferredDate,
        timeWindow: bookingRequests.timeWindow,
        name: bookingRequests.contactName,
        phone: bookingRequests.contactPhone,
        email: bookingRequests.contactEmail,
        serviceSlug: bookingRequests.serviceSlug,
        serviceName: services.name,
      })
      .from(bookingRequests)
      .leftJoin(services, eq(services.slug, bookingRequests.serviceSlug))
      .where(where)
      .orderBy(desc(bookingRequests.createdAt), desc(bookingRequests.id))
      .limit(PAGE_SIZE)
      .offset((page - 1) * PAGE_SIZE),
    db.select({ value: count() }).from(bookingRequests).where(where),
  ]);
  return { rows, total: total?.value ?? 0 };
}

/** How many requests each group tab holds, for the current search. */
export async function countRequestsByGroup(q: string) {
  const [row] = await db
    .select({
      open: sql<number>`count(*) filter (where ${inGroup("open")})`.mapWith(Number),
      confirmed: sql<number>`count(*) filter (where ${inGroup("confirmed")})`.mapWith(Number),
      closed: sql<number>`count(*) filter (where ${inGroup("closed")})`.mapWith(Number),
      all: count(),
    })
    .from(bookingRequests)
    .where(searchFor(q));
  return row ?? { open: 0, confirmed: 0, closed: 0, all: 0 };
}

/** Everything the detail page shows for one request, or null when the id matches nothing. */
export async function getRequest(id: string) {
  const [row] = await db
    .select({
      id: bookingRequests.id,
      reference: bookingRequests.reference,
      createdAt: isoUtc(bookingRequests.createdAt),
      updatedAt: isoUtc(bookingRequests.updatedAt),
      status: bookingRequests.status,
      preferredDate: bookingRequests.preferredDate,
      timeWindow: bookingRequests.timeWindow,
      consultationType: bookingRequests.consultationType,
      name: bookingRequests.contactName,
      phone: bookingRequests.contactPhone,
      email: bookingRequests.contactEmail,
      notes: bookingRequests.notes,
      clinicNotes: bookingRequests.clinicNotes,
      serviceSlug: bookingRequests.serviceSlug,
      serviceName: services.name,
    })
    .from(bookingRequests)
    .leftJoin(services, eq(services.slug, bookingRequests.serviceSlug))
    .where(eq(bookingRequests.id, id))
    .limit(1);
  return row ?? null;
}
