import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import {
  confirmEnrollmentAction,
  startEnrollmentAction,
  verifyChallengeAction,
} from "@/backend/actions/mfa";
import { signOutAction } from "@/backend/actions/auth";
import { getAdminSession, hasAal2 } from "@/backend/auth/requireAdmin";
import { createSupabaseServerClient } from "@/backend/supabase/server";
import { MfaChallengeForm, MfaEnrollForm } from "@/frontend/components/forms/MfaForms";
import { CenteredCard } from "@/frontend/components/layout/CenteredCard";
import { mfaPage } from "@/frontend/content/mfa";
import { buttonClass } from "@/frontend/lib/ui";
import { safeAdminNext } from "@/backend/auth/safeNext";

export const metadata: Metadata = { title: mfaPage.title };

/**
 * The second sign-in step, outside the admin layout (which would send an aal1 session straight
 * back here when two-factor is required). Signed out → /login; signed in but not an admin → 404; already aal2 → on to `next`.
 * With a verified authenticator only the code is asked; without one, enrollment is offered.
 */
export default async function MfaPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const raw = (await searchParams).next;
  const next = safeAdminNext(typeof raw === "string" ? raw : "/");

  // The real assurance level, not the gate: with two-factor switched off an admin is let in at
  // aal1, but may still enroll here (and a session that already has a code has nothing to do).
  const session = await getAdminSession();
  if (session.status === "signed_out") redirect("/login");
  if (session.status === "forbidden") notFound();
  if (await hasAal2(session.admin.id)) redirect(next);

  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.mfa.listFactors();
  const enrolled = (data?.totp.length ?? 0) > 0;

  return (
    <CenteredCard title={mfaPage.title}>
      {enrolled ? (
        <MfaChallengeForm action={verifyChallengeAction} next={next} />
      ) : (
        <MfaEnrollForm
          startAction={startEnrollmentAction}
          confirmAction={confirmEnrollmentAction}
          next={next}
        />
      )}
      <form action={signOutAction}>
        <button type="submit" className={`${buttonClass.secondary} w-full`}>
          {mfaPage.signOut}
        </button>
      </form>
    </CenteredCard>
  );
}
