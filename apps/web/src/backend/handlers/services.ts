import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/backend/db/client";
import { dbErrorCode } from "@ayurshuddhi/db/errors";
import { practitionerServices, practitioners, services } from "@ayurshuddhi/db/schema";
import { catalogError, catalogJson } from "@/backend/handlers/http";

type PublicPractitionerRef = {
  id: string;
  name: string;
  specialization: string | null;
  photoUrl: string | null;
};

type PublicService = {
  id: string;
  slug: string;
  name: string;
  category: string | null;
  description: string | null;
  imageUrl: string | null;
  durationMinutes: number;
  pricePaise: number;
  consultationTypes: ("in_person" | "online_video")[];
  practitioners: PublicPractitionerRef[];
};

/** GET /api/services: active services, each with its active practitioners. Public fields only. */
export async function handleServices(): Promise<Response> {
  try {
    const rows = await db
      .select({
        id: services.id,
        slug: services.slug,
        name: services.name,
        category: services.category,
        description: services.description,
        imageUrl: services.imageUrl,
        durationMinutes: services.durationMinutes,
        pricePaise: services.pricePaise,
        consultationTypes: services.consultationTypes,
        practitionerId: practitioners.id,
        practitionerName: practitioners.name,
        specialization: practitioners.specialization,
        photoUrl: practitioners.photoUrl,
      })
      .from(services)
      .leftJoin(practitionerServices, eq(practitionerServices.serviceId, services.id))
      .leftJoin(
        practitioners,
        and(
          eq(practitioners.id, practitionerServices.practitionerId),
          eq(practitioners.active, true),
        ),
      )
      .where(eq(services.active, true))
      .orderBy(asc(services.sortOrder), asc(services.name), asc(practitioners.name));

    const byId = new Map<string, PublicService>();
    for (const row of rows) {
      let service = byId.get(row.id);
      if (!service) {
        service = {
          id: row.id,
          slug: row.slug,
          name: row.name,
          category: row.category,
          description: row.description,
          imageUrl: row.imageUrl,
          durationMinutes: row.durationMinutes,
          pricePaise: row.pricePaise,
          consultationTypes: row.consultationTypes,
          practitioners: [],
        };
        byId.set(row.id, service);
      }
      if (row.practitionerId && row.practitionerName) {
        service.practitioners.push({
          id: row.practitionerId,
          name: row.practitionerName,
          specialization: row.specialization,
          photoUrl: row.photoUrl,
        });
      }
    }

    return catalogJson({ services: Array.from(byId.values()) });
  } catch (error) {
    console.error("[api/services] query failed:", dbErrorCode(error) ?? "unknown");
    return catalogError();
  }
}
