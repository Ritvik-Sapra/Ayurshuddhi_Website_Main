import type { NextRequest } from "next/server";
import { updateSession } from "@/backend/supabase/proxy";

/** Refreshes the Supabase session cookies for every page request. Access control is requireAdmin(). */
export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  // Every page path (no `_next/`, `api/` or file extension).
  matcher: ["/((?!_next/|api/)[^.]*)"],
};
