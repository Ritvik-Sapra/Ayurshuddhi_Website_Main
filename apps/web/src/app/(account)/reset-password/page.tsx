import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { resetPasswordAction } from "@/backend/actions/password";
import { createSupabaseServerClient } from "@/backend/supabase/server";
import { ResetPasswordForm } from "@/frontend/components/forms/ResetPasswordForm";
import { AccountShell } from "@/frontend/components/layout/AccountShell";
import { GlassCard } from "@/frontend/components/ui/GlassCard";
import { getResetPasswordPage } from "@/frontend/content";

export const metadata: Metadata = {
  title: "Reset Password",
  description: "Choose a new password for your AyurshuddhiWellness account.",
  alternates: { canonical: "/reset-password" },
  robots: { index: false, follow: false },
};

/**
 * Reached from the reset email through /auth/confirm (or /auth/callback), which signs the member
 * in. Without a session (link expired, used, or opened in another browser) it sends them to
 * /forgot-password, which says so and offers a new link.
 */
export default async function ResetPasswordPage() {
  const [page, supabase] = await Promise.all([
    getResetPasswordPage(),
    createSupabaseServerClient(),
  ]);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/forgot-password?error=expired");

  return (
    <AccountShell className="items-center px-6 py-16 lg:py-40">
      <GlassCard
        as="section"
        aria-labelledby="reset-heading"
        className="flex w-full max-w-120 flex-col gap-6 px-6 py-10 text-cream"
      >
        <p className="text-body text-accent-soft lg:text-body-l">{page.eyebrow}</p>
        <h1 id="reset-heading" className="text-h4 lg:text-h2">
          {page.title}
        </h1>
        <p className="text-body">{page.intro}</p>
        <ResetPasswordForm content={page} action={resetPasswordAction} />
      </GlassCard>
    </AccountShell>
  );
}
