"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { CheckboxField } from "@/frontend/components/forms/CheckboxField";
import { GoogleButton } from "@/frontend/components/forms/GoogleButton";
import { OrDivider } from "@/frontend/components/forms/OrDivider";
import { Button } from "@/frontend/components/ui/Button";
import { FormField, controlClass } from "@/frontend/components/ui/FormField";
import type { SignUpPageContent } from "@/frontend/content/signup";
import { cn } from "@/frontend/lib/cn";
import { createSupabaseBrowserClient } from "@/frontend/lib/supabaseBrowser";
import { signUpSchema, type SignUpInput } from "@/shared/schemas/signup";

type SignUpFormProps = {
  content: SignUpPageContent["form"];
  /** Safe path to continue to once the account exists. */
  next: string;
  className?: string;
};

const termsLinkClass = "underline underline-offset-2";

/** Sign up (Figma: Sign Up > Create account): Google, or email and password through Supabase Auth. */
export function SignUpForm({ content, next, className }: SignUpFormProps) {
  const router = useRouter();
  const { fields, terms, submit, submitting, checkEmail, googleLabel, authErrorMessage } = content;
  const [confirmEmail, setConfirmEmail] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<SignUpInput>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { fullName: "", phone: "", email: "", password: "", terms: false },
  });

  const onSubmit = handleSubmit(async ({ fullName, phone, email, password }) => {
    const { data, error } = await createSupabaseBrowserClient().auth.signUp({
      email,
      password,
      options: {
        // The schema only lets this through with the terms box ticked; the server copies the
        // time onto the profile (the signup trigger does not).
        data: { full_name: fullName, phone, terms_accepted_at: new Date().toISOString() },
        emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
      },
    });
    if (error) {
      // Deliberately generic: never confirm whether an address already has an account.
      setError("root", { message: authErrorMessage });
      return;
    }
    if (data.session) {
      router.push(next);
      router.refresh();
      return;
    }
    setConfirmEmail(true);
  });

  if (confirmEmail) {
    return (
      <div role="status" className={cn("flex flex-col gap-2 text-cream", className)}>
        <p className="text-h5">{checkEmail.title}</p>
        <p className="text-body">{checkEmail.body}</p>
      </div>
    );
  }

  return (
    <div className={cn("flex flex-col gap-6", className)}>
      <GoogleButton label={googleLabel} errorMessage={authErrorMessage} next={next} />
      <OrDivider label={content.dividerLabel} />
      <form noValidate onSubmit={onSubmit} className="flex flex-col gap-6">
        <div className="grid gap-6 md:grid-cols-2">
          <FormField
            label={fields.fullName.label}
            htmlFor="signup-name"
            error={errors.fullName?.message}
          >
            <input
              id="signup-name"
              type="text"
              autoComplete="name"
              placeholder={fields.fullName.placeholder}
              aria-invalid={errors.fullName ? true : undefined}
              aria-describedby={errors.fullName ? "signup-name-error" : undefined}
              className={controlClass}
              {...register("fullName")}
            />
          </FormField>
          <FormField
            label={fields.phone.label}
            htmlFor="signup-phone"
            error={errors.phone?.message}
          >
            <input
              id="signup-phone"
              type="tel"
              autoComplete="tel"
              placeholder={fields.phone.placeholder}
              aria-invalid={errors.phone ? true : undefined}
              aria-describedby={errors.phone ? "signup-phone-error" : undefined}
              className={controlClass}
              {...register("phone")}
            />
          </FormField>
        </div>

        <FormField label={fields.email.label} htmlFor="signup-email" error={errors.email?.message}>
          <input
            id="signup-email"
            type="email"
            autoComplete="email"
            placeholder={fields.email.placeholder}
            aria-invalid={errors.email ? true : undefined}
            aria-describedby={errors.email ? "signup-email-error" : undefined}
            className={controlClass}
            {...register("email")}
          />
        </FormField>

        <FormField
          label={fields.password.label}
          htmlFor="signup-password"
          error={errors.password?.message}
        >
          <input
            id="signup-password"
            type="password"
            autoComplete="new-password"
            placeholder={fields.password.placeholder}
            aria-invalid={errors.password ? true : undefined}
            aria-describedby={errors.password ? "signup-password-error" : undefined}
            className={controlClass}
            {...register("password")}
          />
        </FormField>

        <CheckboxField id="signup-terms" error={errors.terms?.message} {...register("terms")}>
          {terms.before}
          <Link
            href={terms.termsHref}
            target="_blank"
            rel="noopener noreferrer"
            className={termsLinkClass}
          >
            {terms.termsLabel}
            <span className="sr-only"> (opens in a new tab)</span>
          </Link>
          {terms.between}
          <Link
            href={terms.privacyHref}
            target="_blank"
            rel="noopener noreferrer"
            className={termsLinkClass}
          >
            {terms.privacyLabel}
            <span className="sr-only"> (opens in a new tab)</span>
          </Link>
          {terms.after}
        </CheckboxField>

        {errors.root?.message ? (
          <p role="alert" className="text-small text-accent-soft">
            {errors.root.message}
          </p>
        ) : null}

        <Button type="submit" disabled={isSubmitting} aria-busy={isSubmitting} className="w-fit">
          {isSubmitting ? submitting : submit}
        </Button>
      </form>
    </div>
  );
}
