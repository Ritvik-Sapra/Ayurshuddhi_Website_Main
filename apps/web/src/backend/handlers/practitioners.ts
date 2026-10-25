import "server-only";
import { asc, eq } from "drizzle-orm";
import { db } from "@/backend/db/client";
import { dbErrorCode } from "@ayurshuddhi/db/errors";
import { practitioners } from "@ayurshuddhi/db/schema";
import { catalogError, catalogJson } from "@/backend/handlers/http";

/** GET /api/practitioners: active practitioners. Public fields only (no profile link, no timestamps). */
export async function handlePractitioners(): Promise<Response> {
  try {
    const rows = await db
      .select({
        id: practitioners.id,
        name: practitioners.name,
        specialization: practitioners.specialization,
        bio: practitioners.bio,
        photoUrl: practitioners.photoUrl,
      })
      .from(practitioners)
      .where(eq(practitioners.active, true))
      .orderBy(asc(practitioners.name));

    return catalogJson({ practitioners: rows });
  } catch (error) {
    console.error("[api/practitioners] query failed:", dbErrorCode(error) ?? "unknown");
    return catalogError();
  }
}
