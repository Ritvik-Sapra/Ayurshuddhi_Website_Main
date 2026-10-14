"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { CheckboxField } from "@/frontend/components/forms/CheckboxField";
import { Button } from "@/frontend/components/ui/Button";
import { FormField, controlClass } from "@/frontend/components/ui/FormField";
import type { SignUpPageContent } from "@/frontend/content/signup";
import { completeProfileSchema, type CompleteProfileInput } from "@/shared/schemas/completeProfile";
import type { FormResult } from "@/shared/schemas/result";

type CompleteProfileFormProps = {
  content: SignUpPageContent["form"];
  /** Prefilled from the member's profile (or their Google account). */
  defaults: { fullName: string; email: string; phone: string };
  next: string;
  /** Server Action that saves the details for the signed-in member, then redirects to `next`. */
  action: (input: CompleteProfileInput, next: string) => Promise<FormResult>;
};

/** Finishing a Google sign-up: name, phone and agreement to the terms, saved on the member's own profile. */
export function CompleteProfileForm({ content, defaults, next, action }: CompleteProfileFormProps) {
  const { fields, complete, terms, authErrorMessage } = content;
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<CompleteProfileInput>({
    resolver: zodResolver(completeProfileSchema),
    defaultValues: { fullName: defaults.fullName, phone: defaults.phone, terms: false },
  });

  const onSubmit = handleSubmit(async (values) => {
    // On success the action redirects, so a result only ever arrives for a failure.
    const result = await action(values, next);
    if (result.ok) return;
    for (const [field, messages] of Object.entries(result.fieldErrors ?? {})) {
      const message = messages?.[0];
      if (message && (field === "fullName" || field === "phone" || field === "terms")) {
        setError(field, { message });
      }
    }
    setError("root", { message: result.message || authErrorMessage });
  });

  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-6">
      <FormField
        label={fields.fullName.label}
        htmlFor="complete-name"
        error={errors.fullName?.message}
      >
        <input
          id="complete-name"
          type="text"
          autoComplete="name"
          placeholder={fields.fullName.placeholder}
          aria-invalid={errors.fullName ? true : undefined}
          aria-describedby={errors.fullName ? "complete-name-error" : undefined}
          className={controlClass}
          {...register("fullName")}
        />
      </FormField>

      <FormField label={fields.email.label} htmlFor="complete-email">
        <input
          id="complete-email"
          type="email"
          value={defaults.email}
          readOnly
          aria-describedby="complete-email-note"
          className={controlClass}
        />
        <p id="complete-email-note" className="text-small text-cream/85">
          {complete.emailNote}
        </p>
      </FormField>

      <FormField label={fields.phone.label} htmlFor="complete-phone" error={errors.phone?.message}>
        <input
          id="complete-phone"
          type="tel"
          autoComplete="tel"
          placeholder={fields.phone.placeholder}
          aria-invalid={errors.phone ? true : undefined}
          aria-describedby={errors.phone ? "complete-phone-error" : undefined}
          className={controlClass}
          {...register("phone")}
        />
      </FormField>

      {/* Google sign-ups never saw the sign-up form, so they agree to the terms here. */}
      <CheckboxField id="complete-terms" error={errors.terms?.message} {...register("terms")}>
        {terms.before}
        <Link
          href={terms.termsHref}
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-2"
        >
          {terms.termsLabel}
          <span className="sr-only"> (opens in a new tab)</span>
        </Link>
        {terms.between}
        <Link
          href={terms.privacyHref}
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-2"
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
        {isSubmitting ? complete.submitting : complete.submit}
      </Button>
    </form>
  );
}
