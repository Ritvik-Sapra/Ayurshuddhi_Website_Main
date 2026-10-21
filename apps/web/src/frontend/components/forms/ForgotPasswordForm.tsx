"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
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
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  const onSubmit = handleSubmit(async (values) => {
    const result = await action(values).catch(() => null);
    if (result?.ok) {
      setSent(true);
      return;
    }
    const emailError = result && !result.ok ? result.fieldErrors?.email?.[0] : undefined;
    if (emailError) setError("email", { message: emailError });
    setError("root", { message: (result && !result.ok && result.message) || content.errorMessage });
  });

  if (sent) {
    return (
      <div role="status" className="flex flex-col gap-2">
        <p className="text-h5">{content.sent.title}</p>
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
        <p role="alert" className="text-small text-accent-soft">
          {errors.root.message}
        </p>
      ) : null}
      <Button
        type="submit"
        disabled={isSubmitting}
        aria-busy={isSubmitting}
        className="w-full md:w-fit"
      >
        {isSubmitting ? content.submitting : content.submit}
      </Button>
    </form>
  );
}
