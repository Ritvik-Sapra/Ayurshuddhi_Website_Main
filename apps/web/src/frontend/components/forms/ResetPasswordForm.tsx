"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm, type FieldPath } from "react-hook-form";
import { Button } from "@/frontend/components/ui/Button";
import { FormField, controlClass } from "@/frontend/components/ui/FormField";
import type { ResetPasswordPageContent } from "@/frontend/content/password";
import { resetPasswordSchema, type ResetPasswordInput } from "@ayurshuddhi/shared/schemas/password";
import type { FormResult } from "@ayurshuddhi/shared/schemas/result";

type ResetPasswordFormProps = {
  content: ResetPasswordPageContent;
  /** Server Action: redirects to /profile on success. */
  action: (input: unknown) => Promise<FormResult>;
};

/** New password and confirmation, for a member signed in by a reset link. */
export function ResetPasswordForm({ content, action }: ResetPasswordFormProps) {
  const [expired, setExpired] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  const onSubmit = handleSubmit(async (values) => {
    const result = await action(values).catch(() => null);
    if (!result || result.ok) return;
    if (result.code === "session_expired") {
      setExpired(true);
      return;
    }
    for (const [field, messages] of Object.entries(result.fieldErrors ?? {})) {
      const message = messages?.[0];
      if (message && (field === "password" || field === "confirmPassword")) {
        setError(field as FieldPath<ResetPasswordInput>, { message });
      }
    }
    setError("root", { message: result.message || content.errorMessage });
  });

  if (expired) {
    return (
      <div role="status" className="flex flex-col gap-3">
        <p className="text-h5">{content.expired.title}</p>
        <p className="text-body">{content.expired.body}</p>
        <Button href={content.expired.action.href} className="w-full md:w-fit">
          {content.expired.action.label}
        </Button>
      </div>
    );
  }

  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-6">
      <FormField
        label={content.passwordLabel}
        htmlFor="reset-password"
        error={errors.password?.message}
      >
        <input
          id="reset-password"
          type="password"
          autoComplete="new-password"
          aria-invalid={errors.password ? true : undefined}
          aria-describedby={errors.password ? "reset-password-error" : undefined}
          className={controlClass}
          {...register("password")}
        />
      </FormField>
      <FormField
        label={content.confirmLabel}
        htmlFor="reset-confirm"
        error={errors.confirmPassword?.message}
      >
        <input
          id="reset-confirm"
          type="password"
          autoComplete="new-password"
          aria-invalid={errors.confirmPassword ? true : undefined}
          aria-describedby={errors.confirmPassword ? "reset-confirm-error" : undefined}
          className={controlClass}
          {...register("confirmPassword")}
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
