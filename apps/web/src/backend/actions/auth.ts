"use server";
import "server-only";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/backend/supabase/server";

/** Ends the session (clears the Supabase cookies) and returns to the log-in page. */
export async function signOutAction(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect("/login");
}
