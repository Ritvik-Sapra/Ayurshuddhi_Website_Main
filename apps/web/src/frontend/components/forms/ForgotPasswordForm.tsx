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
import type { ForgotPasswordPageContent } from "@/frontend/content/password";
import {
  forgotPasswordSchema,
  type ForgotPasswordInput,
} from "@ayurshuddhi/shared/schemas/password";
import type { FormResult } from "@ayurshuddhi/shared/schemas/result";

type ForgotPasswordFormProps = {
  content: ForgotPasswordPageContent;
  action: (input: unknown) => Promise<FormResult>;
};

/** Asks for a reset link. The answer is the same for every address (no account enumeration). */
export function ForgotPasswordForm({ content, action }: ForgotPasswordFormProps) {
  const [sent, setSent] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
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
      setError("root", {
        message: (result && !result.ok && result.message) || content.errorMessage,
      });
    })(event);

  if (sent) {
    return (
      <div role="status" className="flex flex-col gap-2">
        <p className="font-heading text-h5 font-medium">{content.sent.title}</p>
        <p className="text-body">{content.sent.body}</p>
      </div>
    );
  }

  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-6">
      <FormField label={content.emailLabel} htmlFor="forgot-email" error={errors.email?.message}>
        <input
          id="forgot-email"
          type="email"
          autoComplete="email"
          placeholder={content.emailPlaceholder}
          aria-invalid={errors.email ? true : undefined}
          aria-describedby={errors.email ? "forgot-email-error" : undefined}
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
        {isSubmitting ? content.submitting : content.submit}
      </Button>
    </form>
  );
}
