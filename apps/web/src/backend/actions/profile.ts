"use server";
import "server-only";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/backend/db/client";
import { dbErrorCode } from "@ayurshuddhi/db/errors";
import { profiles } from "@ayurshuddhi/db/schema";
import { recordConsent } from "@/backend/services/consent";
import { checkRateLimit } from "@/backend/services/rateLimit";
import { createSupabaseServerClient } from "@/backend/supabase/server";
import { completeProfileSchema } from "@ayurshuddhi/shared/schemas/completeProfile";
import { profileDetailsSchema } from "@ayurshuddhi/shared/schemas/profileDetails";
import type { FormResult } from "@ayurshuddhi/shared/schemas/result";
import { safeNextPath } from "@ayurshuddhi/shared/safeNextPath";

/** Per signed-in member: 10 detail changes an hour. */
const EDIT_LIMIT = { max: 10, windowMs: 60 * 60 * 1000 };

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
  if (!user?.email_confirmed_at) redirect("/login");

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

/**
 * Saves the name and phone a member edited on /profile. Only the signed-in member's own row, by
 * the verified `getUser()` id (never anything the client sends); consent is not touched, so a
 * member who withdrew it can still correct their details. The email is not editable here.
 */
export async function updateProfileDetailsAction(input: unknown): Promise<FormResult> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email_confirmed_at) redirect("/login?next=%2Fprofile");

  const parsed = profileDetailsSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: "Please check the highlighted fields.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const limited = await checkRateLimit("profile", [`user:${user.id}`], EDIT_LIMIT);
  if (limited === "limited") {
    return {
      ok: false,
      message: "You've changed your details several times. Please try again later.",
    };
  }
  if (limited === "unavailable") {
    return { ok: false, message: "Something went wrong on our side. Please try again." };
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
  } catch (error) {
    // Code only: drizzle's error message includes the query parameters (name, phone).
    console.error("[update-profile] failed:", dbErrorCode(error) ?? "unknown");
    return { ok: false, message: "Something went wrong on our side. Please try again." };
  }

  revalidatePath("/profile");
  return { ok: true };
}
