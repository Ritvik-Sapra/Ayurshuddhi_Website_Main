"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm, type FieldPath, type Resolver } from "react-hook-form";
import { ConsentField } from "@/frontend/components/forms/ConsentField";
import { Button } from "@/frontend/components/ui/Button";
import { FormField, controlClass } from "@/frontend/components/ui/FormField";
import type { SignUpPageContent } from "@/frontend/content/signup";
import { completeProfileSchema } from "@/shared/schemas/completeProfile";
import type { FormResult } from "@/shared/schemas/result";
import { signUpSchema, type SignUpFormValues } from "@/shared/schemas/signup";

type Mode =
  /** Email sign-up: credentials, profile details and consent; the server action calls signUp. */
  | { mode: "signup" }
  /** Finishing a Google sign-up (or a withdrawn / outdated consent): email is read-only. */
  | { mode: "complete"; defaults: { fullName: string; email: string; phone: string } };

type AccountFormProps = Mode & {
  content: SignUpPageContent["form"];
  /** Safe path to continue to afterwards (validated again on the server). */
  next: string;
  /** Server Action. Redirects on success, or returns a failure (or "check your email"). */
  action: (input: unknown, next: string) => Promise<FormResult>;
};

const FIELDS: readonly FieldPath<SignUpFormValues>[] = [
  "fullName",
  "phone",
  "email",
  "password",
  "consent",
];

/**
 * One form for both ways into an account: the email sign-up form and the step that finishes a
 * Google sign-up. Both ask for name, phone and consent (the checkbox starts unticked).
 */
export function AccountForm(props: AccountFormProps) {
  const { content, next, action } = props;
  const { fields, complete, checkEmail, authErrorMessage } = content;
  const signup = props.mode === "signup";
  const [checkYourEmail, setCheckYourEmail] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<SignUpFormValues>({
    // The schemas type the checkbox as `true` (the only valid answer); the form holds a boolean
    // that starts false, hence the cast.
    resolver: (signup
      ? zodResolver(signUpSchema)
      : zodResolver(completeProfileSchema)) as unknown as Resolver<SignUpFormValues>,
    defaultValues: {
      fullName: signup ? "" : props.defaults.fullName,
      phone: signup ? "" : props.defaults.phone,
      email: signup ? "" : props.defaults.email,
      password: "",
      // Never pre-ticked, and never taken from the URL.
      consent: false,
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    // On success the action redirects (or asks the member to check their email).
    const result = await action(values, next);
    if (result.ok) {
      if (result.checkEmail) setCheckYourEmail(true);
      return;
    }
    for (const [field, messages] of Object.entries(result.fieldErrors ?? {})) {
      const message = messages?.[0];
      if (message && (FIELDS as readonly string[]).includes(field)) {
        setError(field as FieldPath<SignUpFormValues>, { message });
      }
    }
    setError("root", { message: result.message || authErrorMessage });
  });

  if (checkYourEmail) {
    return (
      <div role="status" className="flex flex-col gap-2 text-cream">
        <p className="text-h5">{checkEmail.title}</p>
        <p className="text-body">{checkEmail.body}</p>
      </div>
    );
  }

  const id = (name: string) => `${props.mode}-${name}`;
  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-6">
      <div className="grid gap-6 md:grid-cols-2">
        <FormField
          label={fields.fullName.label}
          htmlFor={id("name")}
          error={errors.fullName?.message}
        >
          <input
            id={id("name")}
            type="text"
            autoComplete="name"
            placeholder={fields.fullName.placeholder}
            aria-invalid={errors.fullName ? true : undefined}
            aria-describedby={errors.fullName ? `${id("name")}-error` : undefined}
            className={controlClass}
            {...register("fullName")}
          />
        </FormField>
        <FormField label={fields.phone.label} htmlFor={id("phone")} error={errors.phone?.message}>
          <input
            id={id("phone")}
            type="tel"
            autoComplete="tel"
            placeholder={fields.phone.placeholder}
            aria-invalid={errors.phone ? true : undefined}
            aria-describedby={errors.phone ? `${id("phone")}-error` : undefined}
            className={controlClass}
            {...register("phone")}
          />
        </FormField>
      </div>

      {signup ? (
        <>
          <FormField label={fields.email.label} htmlFor={id("email")} error={errors.email?.message}>
            <input
              id={id("email")}
              type="email"
              autoComplete="email"
              placeholder={fields.email.placeholder}
              aria-invalid={errors.email ? true : undefined}
              aria-describedby={errors.email ? `${id("email")}-error` : undefined}
              className={controlClass}
              {...register("email")}
            />
          </FormField>
          <FormField
            label={fields.password.label}
            htmlFor={id("password")}
            error={errors.password?.message}
          >
            <input
              id={id("password")}
              type="password"
              autoComplete="new-password"
              placeholder={fields.password.placeholder}
              aria-invalid={errors.password ? true : undefined}
              aria-describedby={errors.password ? `${id("password")}-error` : undefined}
              className={controlClass}
              {...register("password")}
            />
          </FormField>
        </>
      ) : (
        <FormField label={fields.email.label} htmlFor={id("email")}>
          <input
            id={id("email")}
            type="email"
            value={props.defaults.email}
            readOnly
            aria-describedby={`${id("email")}-note`}
            className={controlClass}
          />
          <p id={`${id("email")}-note`} className="text-small text-cream/85">
            {complete.emailNote}
          </p>
        </FormField>
      )}

      <ConsentField id={id("consent")} error={errors.consent?.message} {...register("consent")} />

      {errors.root?.message ? (
        <p role="alert" className="text-small text-accent-soft">
          {errors.root.message}
        </p>
      ) : null}

      <Button type="submit" disabled={isSubmitting} aria-busy={isSubmitting} className="w-fit">
        {signup
          ? isSubmitting
            ? content.submitting
            : content.submit
          : isSubmitting
            ? complete.submitting
            : complete.submit}
      </Button>
    </form>
  );
}
