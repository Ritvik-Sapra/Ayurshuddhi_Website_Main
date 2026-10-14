import { AccountForm } from "@/frontend/components/forms/AccountForm";
import { GoogleButton } from "@/frontend/components/forms/GoogleButton";
import { OrDivider } from "@/frontend/components/forms/OrDivider";
import type { SignUpPageContent } from "@/frontend/content/signup";
import { cn } from "@/frontend/lib/cn";
import type { FormResult } from "@/shared/schemas/result";

type SignUpFormProps = {
  content: SignUpPageContent["form"];
  /** Safe path to continue to once the account exists. */
  next: string;
  /** Server Action for the email form (see src/backend/actions/signup.ts). */
  action: (input: unknown, next: string) => Promise<FormResult>;
  className?: string;
};

/**
 * Sign up (Figma: Sign Up > Create account): Google, or the email form. Google accounts give
 * consent on the next step (/signup?complete=1), where the same form asks for it.
 */
export function SignUpForm({ content, next, action, className }: SignUpFormProps) {
  return (
    <div className={cn("flex flex-col gap-6", className)}>
      <GoogleButton
        label={content.googleLabel}
        errorMessage={content.authErrorMessage}
        next={next}
      />
      <OrDivider label={content.dividerLabel} />
      <AccountForm mode="signup" content={content} next={next} action={action} />
    </div>
  );
}
