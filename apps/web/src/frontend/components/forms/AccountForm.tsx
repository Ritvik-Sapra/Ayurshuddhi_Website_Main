"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { type BaseSyntheticEvent, useRef, useSyncExternalStore } from "react";
import { useForm, type FieldPath, type Resolver, useWatch } from "react-hook-form";
import { ConsentField, SignUpAgreement } from "@/frontend/components/forms/ConsentField";
import {
  TurnstileField,
  type TurnstileFieldHandle,
} from "@/frontend/components/forms/TurnstileField";
import { Button } from "@/frontend/components/ui/Button";
import { FormField, controlClass } from "@/frontend/components/ui/FormField";
import { PasswordField } from "@/frontend/components/ui/PasswordField";
import type { SignUpPageContent } from "@/frontend/content/signup";
import { completeProfileSchema } from "@ayurshuddhi/shared/schemas/completeProfile";
import type { FormResult } from "@ayurshuddhi/shared/schemas/result";
import { PASSWORD_RULES } from "@ayurshuddhi/shared/schemas/password";
import { signUpFormSchema, type SignUpFormValues } from "@ayurshuddhi/shared/schemas/signup";

type Mode =
  /** Email sign-up: credentials and profile details; the server action calls signUp. */
  | { mode: "signup" }
  /** Finishing a Google sign-up (or a withdrawn / outdated consent): email is read-only. */
  | { mode: "complete"; defaults: { fullName: string; email: string; phone: string } };

type AccountFormProps = Mode & {
  content: SignUpPageContent["form"];
  /** Safe path to continue to afterwards (validated again on the server). */
  next: string;
  /** Server Action. Redirects on success, or returns a failure (or "check your email"). */
  action: (input: unknown, next: string) => Promise<FormResult>;
  /** Called when the server asks the member to check their email (sign-up mode); the parent shows that state. */
  onCheckEmail?: () => void;
};

/** The sign-up fields plus the consent checkbox, which only the complete-profile step shows. */
type AccountFormValues = SignUpFormValues & { consent?: boolean };

const subscribe = () => () => {};

const FIELDS: readonly FieldPath<AccountFormValues>[] = [
  "fullName",
  "phone",
  "email",
  "password",
  "confirmPassword",
  "consent",
];

/**
 * One form for both ways into an account: the email sign-up form and the step that finishes a
 * Google sign-up. Both ask for name and phone. Consent differs: email sign-up states that
 * creating the account means agreeing to the terms (recorded when the email is confirmed), while
 * the Google step has a checkbox that starts unticked.
 */
export function AccountForm(props: AccountFormProps) {
  const { content, next, action, onCheckEmail } = props;
  const { fields, complete, authErrorMessage } = content;
  const signup = props.mode === "signup";
  const hydrated = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );

  const {
    register,
    handleSubmit,
    setError,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm<AccountFormValues>({
    // The complete-profile schema types the checkbox as `true` (the only valid answer); the form
    // holds a boolean that starts false, hence the cast.
    resolver: (signup
      ? zodResolver(signUpFormSchema)
      : zodResolver(completeProfileSchema)) as unknown as Resolver<AccountFormValues>,
    defaultValues: {
      fullName: signup ? "" : props.defaults.fullName,
      phone: signup ? "" : props.defaults.phone,
      email: signup ? "" : props.defaults.email,
      password: "",
      confirmPassword: "",
      website: "",
      turnstileToken: "",
      // Never pre-ticked, and never taken from the URL. Email sign-up has no checkbox.
      ...(signup ? {} : { consent: false }),
    },
  });

  const turnstile = useRef<TurnstileFieldHandle>(null);
  const token = useWatch({ control, name: "turnstileToken" });
  const password = useWatch({ control, name: "password" }) ?? "";
  const confirmPassword = useWatch({ control, name: "confirmPassword" }) ?? "";
  // The server checks every rule again; this only keeps the button off until the form can pass.
  const passwordReady =
    PASSWORD_RULES.every((rule) => rule.test(password)) && password === confirmPassword;

  const onSubmit = (event: BaseSyntheticEvent) =>
    handleSubmit(async (values) => {
      // The token in `values` is spent by this request: get a new one while it is in flight.
      turnstile.current?.reset();
      // On success the action redirects (or asks the member to check their email).
      const result = await action(values, next);
      if (result.ok) {
        if (result.checkEmail) onCheckEmail?.();
        return;
      }
      for (const [field, messages] of Object.entries(result.fieldErrors ?? {})) {
        const message = messages?.[0];
        if (message && (FIELDS as readonly string[]).includes(field)) {
          setError(field as FieldPath<AccountFormValues>, { message });
        }
      }
      setError("root", { message: result.message || authErrorMessage });
    })(event);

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
            disabled={!hydrated}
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
            disabled={!hydrated}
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
          <PasswordField
            id={id("password")}
            disabled={!hydrated}
            label={fields.password.label}
            value={password}
            error={errors.password?.message}
            placeholder={fields.password.placeholder}
            checklist
            {...register("password")}
          />
          <PasswordField
            id={id("confirm-password")}
            disabled={!hydrated}
            label={fields.confirmPassword.label}
            value={confirmPassword}
            error={errors.confirmPassword?.message}
            placeholder={fields.confirmPassword.placeholder}
            matches={password}
            {...register("confirmPassword")}
          />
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

      {signup ? (
        <SignUpAgreement id={id("agreement")} />
      ) : (
        <ConsentField
          disabled={!hydrated}
          id={id("consent")}
          error={errors.consent?.message}
          {...register("consent")}
        />
      )}

      {signup ? (
        // Honeypot: hidden from people and assistive tech; bots fill it in. The server then
        // answers as if it worked, without ever contacting Supabase (so no junk account or email).
        <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
          <label htmlFor={id("website")}>Website</label>
          <input
            id={id("website")}
            type="text"
            tabIndex={-1}
            autoComplete="off"
            {...register("website")}
          />
        </div>
      ) : null}

      {errors.root?.message ? (
        <p role="alert" className="text-small text-error">
          {errors.root.message}
        </p>
      ) : null}

      {signup ? (
        <TurnstileField ref={turnstile} onToken={(value) => setValue("turnstileToken", value)} />
      ) : null}

      <Button
        type="submit"
        disabled={!hydrated || isSubmitting || (signup && (!token || !passwordReady))}
        aria-busy={isSubmitting}
        className="w-full md:w-fit"
      >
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
