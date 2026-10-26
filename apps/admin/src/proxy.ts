import type { NextRequest } from "next/server";
import { updateSession } from "@/backend/supabase/proxy";

/** Sends visitors without a session to /login at once, and refreshes the Supabase session cookies of everyone else. Access control is requireAdmin(). */
export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  // Every page path (no `_next/`, `api/` or file extension).
  matcher: ["/((?!_next/|api/)[^.]*)"],
};
