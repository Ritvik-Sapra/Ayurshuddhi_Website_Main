import "server-only";
import { and, asc, eq, sql } from "drizzle-orm";
import { db } from "@/backend/db/client";
import { practitionerServices, practitioners, services } from "@ayurshuddhi/db/schema";

/** A service that can be booked online, with the practitioner who takes its bookings. */
export type BookableService = {
  serviceId: string;
  slug: string;
  name: string;
  durationMinutes: number;
  pricePaise: number;
  practitionerId: string;
};

/**
 * Active services with at least one active practitioner. When several practitioners offer a
 * service, the first by name takes its bookings: /book shows that practitioner's slots and
 * POST /api/book books with them, both through this query, so the two always agree.
 */
async function queryBookable(
  slug?: string,
  executor: Pick<typeof db, "selectDistinctOn"> = db,
): Promise<(BookableService & { sortOrder: number })[]> {
  return executor
    .selectDistinctOn([services.id], {
      serviceId: services.id,
      slug: services.slug,
      name: services.name,
      durationMinutes: services.durationMinutes,
      pricePaise: services.pricePaise,
      sortOrder: services.sortOrder,
      practitionerId: practitioners.id,
    })
    .from(services)
    .innerJoin(practitionerServices, eq(practitionerServices.serviceId, services.id))
    .innerJoin(
      practitioners,
      and(
        eq(practitioners.id, practitionerServices.practitionerId),
        eq(practitioners.active, true),
      ),
    )
    .where(
      and(
        eq(services.active, true),
        sql`'in_person' = any(${services.consultationTypes})`,
        slug === undefined ? undefined : eq(services.slug, slug),
      ),
    )
    .orderBy(asc(services.id), asc(practitioners.name), asc(practitioners.id));
}

function toBookable(row: BookableService): BookableService {
  return {
    serviceId: row.serviceId,
    slug: row.slug,
    name: row.name,
    durationMinutes: row.durationMinutes,
    pricePaise: row.pricePaise,
    practitionerId: row.practitionerId,
  };
}

/** Every bookable service, in the catalog's order. */
export async function getBookableServices(): Promise<BookableService[]> {
  const rows = await queryBookable();
  return rows
    .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))
    .map(toBookable);
}

/** One bookable service by slug, or undefined when it is unknown, inactive or has no practitioner. */
export async function getBookableService(
  slug: string,
  executor?: Pick<typeof db, "selectDistinctOn">,
): Promise<BookableService | undefined> {
  const [row] = await queryBookable(slug, executor);
  return row ? toBookable(row) : undefined;
}
