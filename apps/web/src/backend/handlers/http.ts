import "server-only";
import type { MemberStatus } from "@/backend/services/profile";
import type { FormResult } from "@ayurshuddhi/shared/schemas/result";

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

/**
 * 403 for a signed-in member who may not book or contact the clinic yet, or null when they may.
 * Clients send the member to /signup?complete=1 for either code.
 */
export function memberAccessDenied(status: MemberStatus): Response | null {
  if (status.eligibility === "profile_incomplete") {
    return json(
      {
        ok: false,
        code: "profile_incomplete",
        message: "Please add your name and phone number to your profile first.",
      },
      403,
    );
  }
  if (status.eligibility === "consent_required") {
    return json(
      {
        ok: false,
        code: "consent_required",
        message: "Please accept our Terms & Conditions and Privacy Policy to continue.",
      },
      403,
    );
  }
  return null;
}
