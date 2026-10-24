"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type BaseSyntheticEvent, useRef } from "react";
import { useForm, useWatch } from "react-hook-form";
import { GoogleButton } from "@/frontend/components/forms/GoogleButton";
import { OrDivider } from "@/frontend/components/forms/OrDivider";
import {
  TurnstileField,
  type TurnstileFieldHandle,
} from "@/frontend/components/forms/TurnstileField";
import { Button } from "@/frontend/components/ui/Button";
import { FormField, controlClass, textLinkClass } from "@/frontend/components/ui/FormField";
import type { SignInFormCopy } from "@/frontend/content/signin";
import { createSupabaseBrowserClient } from "@/frontend/lib/supabaseBrowser";
import { BOT_CHECK_FAILED_MESSAGE } from "@ayurshuddhi/shared/constants";
import { signInSchema, type SignInInput } from "@ayurshuddhi/shared/schemas/signin";

type SignInFormProps = {
  copy: SignInFormCopy;
  /** Safe path to continue to after signing in. */
  next: string;
  /** True when the page was reached from a failed OAuth callback (/login?error=auth). */
  authFailed?: boolean;
};

/** Sign-in form (Figma: Sign In frames): Google, or email and password through Supabase Auth. */
export function SignInForm({ copy, next, authFailed = false }: SignInFormProps) {
  const router = useRouter();
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm<SignInInput>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: "", password: "", turnstileToken: "" },
  });
  const turnstile = useRef<TurnstileFieldHandle>(null);
  const token = useWatch({ control, name: "turnstileToken" });

  const onSubmit = (event: BaseSyntheticEvent) =>
    handleSubmit(async ({ email, password, turnstileToken }) => {
      // The token is spent by this request: get a new one now, so a retry has one.
      turnstile.current?.reset();
      const { error } = await createSupabaseBrowserClient().auth.signInWithPassword({
        email,
        password,
        // Supabase checks it once its CAPTCHA protection is on, and ignores it before.
        options: { captchaToken: turnstileToken },
      });
      if (error) {
        if (error.code === "captcha_failed") {
          setError("root", { type: "captcha", message: BOT_CHECK_FAILED_MESSAGE });
          return;
        }
        // Credential failures are 400s; anything else (network, rate limit) gets the generic text.
        setError("root", {
          type: error.status === 400 ? "credentials" : "other",
          message: copy.authErrorMessage,
        });
        return;
      }
      router.push(next);
      router.refresh();
    })(event);

  const credentialsFailed = errors.root?.type === "credentials";
  const rootError =
    errors.root?.message ??
    errors.turnstileToken?.message ??
    (authFailed ? copy.authErrorMessage : undefined);

  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-6">
      <GoogleButton label={copy.googleLabel} errorMessage={copy.authErrorMessage} next={next} />
      <OrDivider label={copy.dividerLabel} />
      <FormField label={copy.emailLabel} htmlFor="signin-email" error={errors.email?.message}>
        <input
          id="signin-email"
          type="email"
          autoComplete="email"
          placeholder={copy.emailPlaceholder}
          aria-invalid={errors.email ? true : undefined}
          aria-describedby={errors.email ? "signin-email-error" : undefined}
          className={controlClass}
          {...register("email")}
        />
      </FormField>

      <FormField
        label={copy.passwordLabel}
        htmlFor="signin-password"
        error={errors.password?.message}
      >
        <input
          id="signin-password"
          type="password"
          autoComplete="current-password"
          placeholder={copy.passwordPlaceholder}
          aria-invalid={errors.password ? true : undefined}
          aria-describedby={errors.password ? "signin-password-error" : undefined}
          className={controlClass}
          {...register("password")}
        />
      </FormField>

      <Link
        href={copy.forgotHref}
        // The pseudo-element grows the hit area to 44px without moving the 20px Figma line.
        className="relative self-end text-small text-cream underline underline-offset-2 after:absolute after:-inset-y-3 after:inset-x-0 after:content-['']"
      >
        {copy.forgotLabel}
      </Link>

      {credentialsFailed ? (
        <p role="alert" className="text-small text-accent-soft">
          {copy.invalidCredentials.message} {copy.invalidCredentials.prompt}{" "}
          <Link href={`/signup?next=${encodeURIComponent(next)}`} className={textLinkClass}>
            {copy.invalidCredentials.linkLabel}
          </Link>
        </p>
      ) : rootError ? (
        <p role="alert" className="text-small text-accent-soft">
          {rootError}
        </p>
      ) : null}

      <TurnstileField ref={turnstile} onToken={(value) => setValue("turnstileToken", value)} />

      <Button
        type="submit"
        disabled={isSubmitting || !token}
        aria-busy={isSubmitting}
        className="w-full md:w-fit"
      >
        {isSubmitting ? copy.submittingLabel : copy.submitLabel}
      </Button>
    </form>
  );
}
