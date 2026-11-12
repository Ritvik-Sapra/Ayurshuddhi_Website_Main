import "server-only";
import { cookies } from "next/headers";
import { signOut as signOutSession } from "@ayurshuddhi/db/signOut";
import { authCookieOptions, env } from "@/backend/env";
import { clearRecoveryGrant } from "@/backend/services/recoveryGrant";
import { createSupabaseServerClient } from "@/backend/supabase/server";

/** Revokes sessions and returns the login destination after clearing this browser's cookies. */
export async function signOut() {
  return signOutSession({
    jar: await cookies(),
    createClient: createSupabaseServerClient,
    supabaseUrl: env.NEXT_PUBLIC_SUPABASE_URL,
    cookieOptions: authCookieOptions,
    clearRecoveryGrant,
  });
}
