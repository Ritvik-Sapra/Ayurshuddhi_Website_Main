import "server-only";
import type { User } from "@supabase/supabase-js";
import { dbErrorCode } from "@ayurshuddhi/db/errors";
import { hasActiveConsent, recordConsent } from "@/backend/services/consent";
import { syncProfileFromAuth } from "@/backend/services/profile";
import { PRIVACY_VERSION, TERMS_VERSION } from "@ayurshuddhi/shared/constants";

/**
 * Records the agreement a member made by creating an account with email and password, now that
 * they have proven the address by confirming it. The sign-up action noted the Terms and Privacy
 * versions they were shown in their metadata; consent is recorded (source "signup") only if both
 * are still the current versions. If the policy changed in between, or the metadata is missing
 * (an account made some other way), nothing is recorded and the member is asked on the
 * complete-profile step instead.
 *
 * `user` MUST come from the verified `verifyOtp()` result. Never throws: if this fails, the member
 * is simply asked for consent on the complete-profile step.
 */
export async function acceptSignUpConsent(user: User): Promise<void> {
  const metadata = user.user_metadata ?? {};
  if (metadata.terms_version !== TERMS_VERSION || metadata.privacy_version !== PRIVACY_VERSION) {
    return;
  }

  try {
    // Make sure the profile exists with its phone before recording, so a confirmed member whose
    // profile row was missing can go straight in.
    await syncProfileFromAuth(user);
    if (!(await hasActiveConsent(user.id))) await recordConsent(user.id, "granted", "signup");
  } catch (error) {
    console.error("[signup-consent] could not record consent:", dbErrorCode(error) ?? "unknown");
  }
}
