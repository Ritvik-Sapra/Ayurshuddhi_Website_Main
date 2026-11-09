"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch, type FieldPath } from "react-hook-form";
import { Button } from "@/frontend/components/ui/Button";
import { PasswordField } from "@/frontend/components/ui/PasswordField";
import type { ResetPasswordPageContent } from "@/frontend/content/password";
import { resetPasswordSchema, type ResetPasswordInput } from "@ayurshuddhi/shared/schemas/password";
import type { FormResult } from "@ayurshuddhi/shared/schemas/result";

type ResetPasswordFormProps = {
  content: ResetPasswordPageContent;
  /** Server Action: redirects to /profile on success. */
  action: (input: unknown) => Promise<FormResult>;
};

const subscribe = () => () => {};

/** New password and confirmation, for a member signed in by a reset link. */
export function ResetPasswordForm({ content, action }: ResetPasswordFormProps) {
  const router = useRouter();
  const hydrated = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  const password = useWatch({ control, name: "password" }) ?? "";
  const confirmPassword = useWatch({ control, name: "confirmPassword" }) ?? "";

  const onSubmit = handleSubmit(async (values) => {
    const result = await action(values).catch(() => null);
    if (!result || result.ok) return;
    if (result.code === "session_expired") {
      router.replace("/forgot-password?error=expired");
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

  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-6">
      <PasswordField
        disabled={!hydrated}
        id="reset-password"
        label={content.passwordLabel}
        value={password}
        error={errors.password?.message}
        checklist
        {...register("password")}
      />
      <PasswordField
        disabled={!hydrated}
        id="reset-confirm"
        label={content.confirmLabel}
        value={confirmPassword}
        error={errors.confirmPassword?.message}
        matches={password}
        {...register("confirmPassword")}
      />
      {errors.root?.message ? (
        <p role="alert" className="text-small text-error">
          {errors.root.message}
        </p>
      ) : null}
      <Button
        type="submit"
        disabled={!hydrated || isSubmitting}
        aria-busy={isSubmitting}
        className="w-full md:w-fit"
      >
        {isSubmitting ? content.submitting : content.submit}
      </Button>
    </form>
  );
}
