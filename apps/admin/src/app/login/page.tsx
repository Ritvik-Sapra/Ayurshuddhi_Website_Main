import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import {
  signInWithGoogleAction,
  signInWithPasswordAction,
  signOutAction,
} from "@/backend/actions/auth";
import { getAdminSession } from "@/backend/auth/requireAdmin";
import { safeAdminNext } from "@/backend/auth/safeNext";
import { env } from "@/backend/env";
import { LoginForm } from "@/frontend/components/forms/LoginForm";
import { CenteredCard } from "@/frontend/components/layout/CenteredCard";
import { login, notAdminPage } from "@/frontend/content/login";
import { buttonClass } from "@/frontend/lib/ui";

export const maxDuration = 30;

export const metadata: Metadata = { title: login.title };

const searchSchema = z.object({
  error: z.enum(["auth", "google", "unavailable"]).nullable().catch(null),
});

/**
 * Public on purpose: the only page besides /auth/callback and /mfa that does not call
 * requireAdmin(). With a session cookie it looks at who is signed in: an admin goes on to `next`
 * (a safe same-site path, never a sign-in page, so this cannot loop), a signed-in non-admin is
 * told so and can sign out (never redirected back to "/"), and anyone else gets the form.
 */
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const { error: urlError } = searchSchema.parse({ error: params.error ?? null });
  const next = safeAdminNext(typeof params.next === "string" ? params.next : "/");

  const hasSessionCookie = (await cookies()).getAll().some(({ name }) => name.startsWith("sb-"));
  let error = urlError;
  if (hasSessionCookie) {
    const session = await getAdminSession();
    if (session.status === "admin") redirect(next);
    if (session.status === "forbidden") {
      return (
        <CenteredCard title={notAdminPage.title}>
          <p>{notAdminPage.body}</p>
          <form action={signOutAction}>
            <button type="submit" className={`${buttonClass.primary} w-full`}>
              {notAdminPage.signOut}
            </button>
          </form>
        </CenteredCard>
      );
    }
    if (session.status === "unavailable") error = "unavailable";
  }

  return (
    <CenteredCard title={login.title}>
      <p className="text-ink-muted">{login.intro}</p>
      {params.signout === "local" ? <p role="status">{login.localSignOut}</p> : null}
      <LoginForm
        passwordAction={signInWithPasswordAction}
        googleAction={signInWithGoogleAction}
        urlError={error}
        next={next}
        turnstileSiteKey={env.NEXT_PUBLIC_TURNSTILE_SITE_KEY}
      />
      <p className="text-sm text-ink-muted">{login.noAccount}</p>
    </CenteredCard>
  );
}
