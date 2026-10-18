import type { Metadata } from "next";
import Link from "next/link";
import { forgotPasswordAction } from "@/backend/actions/password";
import { ForgotPasswordForm } from "@/frontend/components/forms/ForgotPasswordForm";
import { AccountShell } from "@/frontend/components/layout/AccountShell";
import { GlassCard } from "@/frontend/components/ui/GlassCard";
import { getForgotPasswordPage } from "@/frontend/content";

export const metadata: Metadata = {
  title: "Forgot Password",
  description: "Reset the password for your AyurshuddhiWellness account.",
  alternates: { canonical: "/forgot-password" },
  robots: { index: false, follow: true },
};

/** Forgot password: same glass card as log in. */
export default async function ForgotPasswordPage() {
  const page = await getForgotPasswordPage();
  return (
    <AccountShell className="items-center px-6 py-16 lg:py-40">
      <GlassCard
        as="section"
        aria-labelledby="forgot-heading"
        className="flex w-full max-w-120 flex-col gap-6 px-6 py-10 text-cream"
      >
        <p className="text-body text-accent-soft lg:text-body-l">{page.eyebrow}</p>
        <h1 id="forgot-heading" className="text-h4 lg:text-h2">
          {page.title}
        </h1>
        <p className="text-body">{page.intro}</p>
        <ForgotPasswordForm content={page} action={forgotPasswordAction} />
        <p className="text-small">{page.googleNote}</p>
        <Link
          href={page.backToLogin.href}
          className="w-fit py-2 text-small underline underline-offset-2"
        >
          {page.backToLogin.label}
        </Link>
      </GlassCard>
    </AccountShell>
  );
}
