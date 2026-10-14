import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { completeProfileAction } from "@/backend/actions/profile";
import { signUpAction } from "@/backend/actions/signup";
import { getCurrentMember, isUsable } from "@/backend/services/profile";
import { AuthSwitch } from "@/frontend/components/forms/AuthSwitch";
import { AccountForm } from "@/frontend/components/forms/AccountForm";
import { SignUpForm } from "@/frontend/components/forms/SignUpForm";
import { AccountShell } from "@/frontend/components/layout/AccountShell";
import { SignUpBenefits } from "@/frontend/components/sections/account/SignUpBenefits";
import { GlassCard } from "@/frontend/components/ui/GlassCard";
import { getSignUpPage } from "@/frontend/content";
import { safeNextPath } from "@/shared/safeNextPath";

export const metadata: Metadata = {
  title: "Create Account",
  description:
    "Create your AyurshuddhiWellness account to book and manage consultations, see your visits and keep your treatment plans in one place.",
  alternates: { canonical: "/signup" },
  robots: { index: false, follow: true },
};

/**
 * Sign Up (Figma: Sign Up, desktop and mobile). Two modes: the default account form (Google, or
 * email and password), and `?complete=1` for a signed-in member who cannot book or contact the
 * clinic yet: name or phone missing, or consent missing, withdrawn or for an older version. Form first in the reading order; on desktop the benefits card sits to its left.
 */
export default async function SignUpPage({ searchParams }: PageProps<"/signup">) {
  const params = await searchParams;
  const next = safeNextPath(typeof params.next === "string" ? params.next : null);
  const completing = params.complete === "1";

  const { benefits, form } = await getSignUpPage();

  if (completing) {
    const member = await getCurrentMember();
    if (!member) redirect(`/login?next=${encodeURIComponent(next)}`);
    if (isUsable(member)) redirect(next);

    return (
      <AccountShell className="items-center px-6 py-16 lg:py-40">
        <GlassCard
          as="section"
          aria-labelledby="signup-title"
          className="flex w-full max-w-120 flex-col gap-6 px-6 py-10 text-cream"
        >
          <p className="text-body text-accent-soft lg:text-body-l">{form.complete.eyebrow}</p>
          <h1 id="signup-title" className="text-h4 lg:text-h2">
            {form.complete.title}
          </h1>
          <p className="text-body">{form.complete.intro}</p>
          <AccountForm
            mode="complete"
            content={form}
            defaults={{
              fullName: member.fullName ?? "",
              email: member.email ?? "",
              phone: member.phone ?? "",
            }}
            next={next}
            action={completeProfileAction}
          />
        </GlassCard>
      </AccountShell>
    );
  }

  return (
    <AccountShell className="gap-6 px-6 lg:flex-row lg:items-start lg:gap-6 lg:px-6 xl:gap-12">
      <GlassCard
        as="section"
        aria-labelledby="signup-title"
        className="flex flex-col gap-6 px-6 py-10 lg:min-w-0 lg:flex-1"
      >
        <p className="text-body text-accent-soft lg:text-body-l">{form.eyebrow}</p>
        <h1 id="signup-title" className="text-h4 leading-11 text-cream xl:text-h2 xl:leading-14">
          {form.title}
        </h1>
        <SignUpForm content={form} next={next} action={signUpAction} />
        <AuthSwitch prompt={form.switch.prompt} href={form.switch.href} label={form.switch.label} />
      </GlassCard>

      <SignUpBenefits content={benefits} className="lg:order-first lg:w-80 lg:shrink-0 xl:w-130" />
    </AccountShell>
  );
}
