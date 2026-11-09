"use client";

import { useState } from "react";
import { AccountForm } from "@/frontend/components/forms/AccountForm";
import { AuthSwitch } from "@/frontend/components/forms/AuthSwitch";
import { GoogleButton } from "@/frontend/components/forms/GoogleButton";
import { OrDivider } from "@/frontend/components/forms/OrDivider";
import type { SignUpPageContent } from "@/frontend/content/signup";
import type { FormResult } from "@ayurshuddhi/shared/schemas/result";

type SignUpFormProps = {
  content: SignUpPageContent["form"];
  /** Safe path to continue to once the account exists. */
  next: string;
  /** Server Action for the email form (see src/backend/actions/signup.ts). */
  googleAction: (next: string) => Promise<string | null>;
  action: (input: unknown, next: string) => Promise<FormResult>;
};

/**
 * Sign up (Figma: Sign Up > Create account): the whole card body. Google, or the email form;
 * Google accounts give consent on the next step (/signup?complete=1), where the same form asks.
 * After an email sign-up the card shows only "check your email to confirm your account": the
 * Google button, the form and the log-in link go away, since there is nothing left to do here.
 */
export function SignUpForm({ content, next, action, googleAction }: SignUpFormProps) {
  const [confirmEmail, setConfirmEmail] = useState(false);

  return (
    <>
      <p className="text-body text-accent-soft lg:text-body-l">{content.eyebrow}</p>
      <h1 id="signup-title" className="text-h4 leading-11 text-cream xl:text-h2 xl:leading-14">
        {confirmEmail ? content.checkEmail.title : content.title}
      </h1>
      {confirmEmail ? (
        <p role="status" className="text-body text-cream">
          {content.checkEmail.body}
        </p>
      ) : (
        <>
          <GoogleButton
            googleAction={googleAction}
            label={content.googleLabel}
            errorMessage={content.authErrorMessage}
            next={next}
          />
          <OrDivider label={content.dividerLabel} />
          <AccountForm
            mode="signup"
            content={content}
            next={next}
            action={action}
            onCheckEmail={() => setConfirmEmail(true)}
          />
          <AuthSwitch
            prompt={content.switch.prompt}
            href={content.switch.href}
            label={content.switch.label}
          />
        </>
      )}
    </>
  );
}
