"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { type BaseSyntheticEvent, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import {
  TurnstileField,
  type TurnstileFieldHandle,
} from "@/frontend/components/forms/TurnstileField";
import { Button } from "@/frontend/components/ui/Button";
import { FormField, controlClass } from "@/frontend/components/ui/FormField";
import type { SignInFormCopy } from "@/frontend/content/signin";
import type { FormResult } from "@ayurshuddhi/shared/schemas/result";
import {
  resendConfirmationSchema,
  type ResendConfirmationInput,
} from "@ayurshuddhi/shared/schemas/resendConfirmation";

type ResendConfirmationProps = {
  copy: SignInFormCopy["confirmationFailed"];
  action: (input: unknown) => Promise<FormResult>;
};

/**
 * Shown on /login?error=confirmation_failed: the confirmation link expired or was already used,
 * so the member can ask for a new one. The answer is the same for every address.
 */
export function ResendConfirmation({ copy, action }: ResendConfirmationProps) {
  const [sent, setSent] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm<ResendConfirmationInput>({
    resolver: zodResolver(resendConfirmationSchema),
    defaultValues: { email: "", turnstileToken: "" },
  });
  const turnstile = useRef<TurnstileFieldHandle>(null);
  const token = useWatch({ control, name: "turnstileToken" });

  const onSubmit = (event: BaseSyntheticEvent) =>
    handleSubmit(async (values) => {
      // The token in `values` is spent by this request: get a new one while it is in flight.
      turnstile.current?.reset();
      const result = await action(values).catch(() => null);
      if (result?.ok) {
        setSent(true);
        return;
      }
      const emailError = result && !result.ok ? result.fieldErrors?.email?.[0] : undefined;
      if (emailError) setError("email", { message: emailError });
      setError("root", { message: (result && !result.ok && result.message) || copy.errorMessage });
    })(event);

  if (sent) {
    return (
      <div role="status" className="flex flex-col gap-2 rounded-sm bg-glass-strong p-4">
        <p className="text-body font-semibold">{copy.sentTitle}</p>
        <p className="text-small">{copy.sentBody}</p>
      </div>
    );
  }

  return (
    <form
      noValidate
      onSubmit={onSubmit}
      aria-labelledby="confirmation-failed-title"
      className="flex flex-col gap-4 rounded-sm bg-glass-strong p-4"
    >
      <p id="confirmation-failed-title" role="alert" className="text-body font-semibold text-error">
        {copy.message}
      </p>
      <p className="text-small">{copy.hint}</p>
      <FormField label={copy.emailLabel} htmlFor="resend-email" error={errors.email?.message}>
        <input
          id="resend-email"
          type="email"
          autoComplete="email"
          aria-invalid={errors.email ? true : undefined}
          aria-describedby={errors.email ? "resend-email-error" : undefined}
          className={controlClass}
          {...register("email")}
        />
      </FormField>
      {errors.root?.message ? (
        <p role="alert" className="text-small text-error">
          {errors.root.message}
        </p>
      ) : null}
      <TurnstileField ref={turnstile} onToken={(value) => setValue("turnstileToken", value)} />
      <Button
        type="submit"
        disabled={isSubmitting || !token}
        aria-busy={isSubmitting}
        className="w-full md:w-fit"
      >
        {isSubmitting ? copy.resending : copy.resendLabel}
      </Button>
    </form>
  );
}
