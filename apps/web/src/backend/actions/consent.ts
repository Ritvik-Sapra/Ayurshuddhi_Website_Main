"use server";
import "server-only";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { dbErrorCode } from "@ayurshuddhi/db/errors";
import { recordConsent } from "@/backend/services/consent";
import { createSupabaseServerClient } from "@/backend/supabase/server";
import { grantConsentSchema } from "@ayurshuddhi/shared/schemas/consent";
import type { FormResult } from "@ayurshuddhi/shared/schemas/result";

/** The signed-in member's verified id, or a redirect to log in. */
async function verifiedUserId(): Promise<string> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email_confirmed_at) redirect("/login?next=%2Fprofile");
  return user.id;
}

/**
 * Withdraws consent from the profile page. The member stays signed in, but booking and contact
 * are blocked until they accept again. Nothing is deleted.
 */
export async function withdrawConsentAction(): Promise<FormResult> {
  const userId = await verifiedUserId();
  try {
    await recordConsent(userId, "withdrawn", "profile");
  } catch (error) {
    console.error("[consent] withdraw failed:", dbErrorCode(error) ?? "unknown");
    return { ok: false, message: "We couldn't record that. Please try again." };
  }
  revalidatePath("/profile");
  return { ok: true };
}

/** Accepts the current Terms and Privacy Policy again from the profile page. */
export async function grantConsentAction(input: unknown): Promise<FormResult> {
  const userId = await verifiedUserId();
  const parsed = grantConsentSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: "Please tick the box to accept.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }
  try {
    await recordConsent(userId, "granted", "profile");
  } catch (error) {
    console.error("[consent] grant failed:", dbErrorCode(error) ?? "unknown");
    return { ok: false, message: "We couldn't record that. Please try again." };
  }
  revalidatePath("/profile");
  return { ok: true };
}
