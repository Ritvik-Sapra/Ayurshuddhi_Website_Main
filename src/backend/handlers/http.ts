import "server-only";
import type { FormResult } from "@/shared/schemas/result";

export function json(body: FormResult, status = 200): Response {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

/** Read-only catalog data that changes rarely: cacheable at the edge for a minute. */
const CATALOG_CACHE = "public, s-maxage=60, stale-while-revalidate=300";

export function catalogJson(body: object): Response {
  return Response.json(body, { headers: { "Cache-Control": CATALOG_CACHE } });
}

export function catalogError(): Response {
  return Response.json(
    { error: "Could not load the catalog" },
    { status: 500, headers: { "Cache-Control": "no-store" } },
  );
}
