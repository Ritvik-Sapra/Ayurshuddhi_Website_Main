import type { Metadata } from "next";
import { z } from "zod";
import { signInWithGoogleAction, signInWithPasswordAction } from "@/backend/actions/auth";
import { env } from "@/backend/env";
import { LoginForm } from "@/frontend/components/forms/LoginForm";
import { CenteredCard } from "@/frontend/components/layout/CenteredCard";
import { login } from "@/frontend/content/login";

export const metadata: Metadata = { title: login.title };

const searchSchema = z.object({ error: z.enum(["auth", "google"]).nullable().catch(null) });

/** Public on purpose: the only page besides /auth/callback that does not call requireAdmin(). */
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { error } = searchSchema.parse({ error: (await searchParams).error ?? null });
  return (
    <CenteredCard title={login.title}>
      <p className="text-ink-muted">{login.intro}</p>
      <LoginForm
        passwordAction={signInWithPasswordAction}
        googleAction={signInWithGoogleAction}
        urlError={error}
        turnstileSiteKey={env.NEXT_PUBLIC_TURNSTILE_SITE_KEY}
      />
      <p className="text-sm text-ink-muted">{login.noAccount}</p>
    </CenteredCard>
  );
}
