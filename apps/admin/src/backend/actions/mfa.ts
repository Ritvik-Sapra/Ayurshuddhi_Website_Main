"use server";
import "server-only";
import { redirect } from "next/navigation";
import { getAdminSessionForAction } from "@/backend/auth/requireAdmin";
import { createSupabaseServerClient } from "@/backend/supabase/server";
import type { MfaEnrollResult, MfaVerifyState } from "@ayurshuddhi/shared/schemas/mfa";
import { safeAdminNext } from "@/backend/auth/safeNext";

/**
 * Authenticator-app (TOTP) enrollment and sign-in for admins. These are the only actions besides
 * sign-in/out that run without aal2 (they are how a session gets there), so each one checks for a
 * signed-in admin itself. Factor ids always come from Supabase's list for the verified user, never
 * from the request alone; codes, secrets and QR data are never logged or stored.
 */

const CODE = /^\d{6}$/;

type Supabase = Awaited<ReturnType<typeof createSupabaseServerClient>>;

/** The signed-in admin's TOTP factors from Supabase (verified ones, and leftovers from a half-finished enrollment). */
async function totpFactors(supabase: Supabase) {
  const { data, error } = await supabase.auth.mfa.listFactors();
  if (error || !data) return null;
  return {
    verified: data.totp,
    unverified: data.all.filter(
      (factor) => factor.factor_type === "totp" && factor.status === "unverified",
    ),
  };
}

async function isAdminSession(): Promise<boolean> {
  return (await getAdminSessionForAction()).status === "admin";
}

/** Step 1 of enrollment: drops stale unverified factors, then asks Supabase for a new secret and QR code. */
export async function startEnrollmentAction(): Promise<MfaEnrollResult> {
  if (!(await isAdminSession())) return { ok: false, error: "not_allowed" };
  try {
    const supabase = await createSupabaseServerClient();
    const factors = await totpFactors(supabase);
    if (!factors) return { ok: false, error: "failed" };
    // Never offer enrollment on top of a working factor: that would let a stolen aal1 session add its own.
    if (factors.verified.length > 0) return { ok: false, error: "already_enrolled" };
    for (const stale of factors.unverified)
      await supabase.auth.mfa.unenroll({ factorId: stale.id });

    const { data, error } = await supabase.auth.mfa.enroll({
      factorType: "totp",
      friendlyName: "Authenticator app",
    });
    if (error || !data) return { ok: false, error: "failed" };
    return { ok: true, factorId: data.id, qrCode: data.totp.qr_code, secret: data.totp.secret };
  } catch {
    return { ok: false, error: "failed" };
  }
}

/** Step 2 of enrollment: the first 6-digit code activates the factor and lifts the session to aal2. */
export async function confirmEnrollmentAction(
  factorId: string,
  code: string,
  next: string,
): Promise<MfaVerifyState> {
  if (!(await isAdminSession())) return { error: "not_allowed" };
  if (!CODE.test(code)) return { error: "invalid" };
  try {
    const supabase = await createSupabaseServerClient();
    const factors = await totpFactors(supabase);
    // A stale pending factor is not a second path around an existing authenticator.
    if (
      !factors ||
      factors.verified.length ||
      !factors.unverified.some((factor) => factor.id === factorId)
    )
      return { error: "failed" };
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
    if (error) return { error: "invalid" };
  } catch {
    return { error: "failed" };
  }
  redirect(safeAdminNext(next));
}

/** A code from the admin's existing authenticator: lifts this session from aal1 to aal2. */
export async function verifyChallengeAction(
  _previous: MfaVerifyState,
  formData: FormData,
): Promise<MfaVerifyState> {
  if (!(await isAdminSession())) return { error: "not_allowed" };
  const code = String(formData.get("code") ?? "");
  if (!CODE.test(code)) return { error: "invalid" };
  const next = String(formData.get("next") ?? "/");
  try {
    const supabase = await createSupabaseServerClient();
    const factors = await totpFactors(supabase);
    const factor = factors?.verified[0];
    if (!factor) return { error: "failed" };
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code });
    // The same answer for a wrong, expired or reused code.
    if (error) return { error: "invalid" };
  } catch {
    return { error: "failed" };
  }
  redirect(safeAdminNext(next));
}
