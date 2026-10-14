"use server";
import "server-only";
import { redirect } from "next/navigation";
import { db } from "@/backend/db/client";
import { dbErrorCode } from "@/backend/db/errors";
import { profiles } from "@/backend/db/schema";
import { recordConsent } from "@/backend/services/consent";
import { createSupabaseServerClient } from "@/backend/supabase/server";
import { completeProfileSchema } from "@/shared/schemas/completeProfile";
import type { FormResult } from "@/shared/schemas/result";
import { safeNextPath } from "@/shared/safeNextPath";

/**
 * Finishes a Google sign-up (or brings back a member whose consent was withdrawn or is for an
 * older version): saves name and phone and records consent, all for the signed-in member only
 * (the verified `getUser()` id, never anything the client sends). Then continues to `next`.
 */
export async function completeProfileAction(input: unknown, next: unknown): Promise<FormResult> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const parsed = completeProfileSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: "Please check the highlighted fields.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  try {
    // Upsert: the profiles row may be missing if it was deleted after the signup trigger ran.
    await db
      .insert(profiles)
      .values({
        id: user.id,
        email: user.email ?? null,
        fullName: parsed.data.fullName,
        phone: parsed.data.phone,
      })
      .onConflictDoUpdate({
        target: profiles.id,
        set: { fullName: parsed.data.fullName, phone: parsed.data.phone },
      });
    await recordConsent(user.id, "granted", "complete_profile");
  } catch (error) {
    // Code only: drizzle's error message includes the query parameters (name, phone).
    console.error("[complete-profile] update failed:", dbErrorCode(error) ?? "unknown");
    return { ok: false, message: "Something went wrong on our side. Please try again." };
  }

  redirect(safeNextPath(typeof next === "string" ? next : null));
}
