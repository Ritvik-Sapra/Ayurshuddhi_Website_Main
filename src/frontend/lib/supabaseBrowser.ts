import { createBrowserClient } from "@supabase/ssr";
import { publicEnv } from "@/shared/publicEnv";

/** Supabase client for the browser (OAuth redirect and password sign-in). Uses the public key only. */
export function createSupabaseBrowserClient() {
  return createBrowserClient(
    publicEnv.NEXT_PUBLIC_SUPABASE_URL,
    publicEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
}
