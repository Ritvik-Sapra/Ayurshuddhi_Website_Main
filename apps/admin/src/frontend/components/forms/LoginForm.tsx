"use client";

import { useActionState } from "react";
import { login } from "@/frontend/content/login";
import { buttonClass } from "@/frontend/lib/ui";

type LoginFormProps = {
  /** Server action: email + password sign-in. */
  passwordAction: (
    previous: { error: "invalid" | "failed" } | null,
    formData: FormData,
  ) => Promise<{ error: "invalid" | "failed" } | null>;
  /** Server action: starts the Google redirect. */
  googleAction: () => Promise<void>;
  /** An error carried back in the URL (a failed Google or callback round trip). */
  urlError: "auth" | "google" | null;
};

const inputClass =
  "min-h-11 w-full rounded-card border border-ink-muted bg-canvas px-4 text-base text-ink";

/** Google button and email/password form. There is no sign-up. */
export function LoginForm({ passwordAction, googleAction, urlError }: LoginFormProps) {
  const [state, formAction, pending] = useActionState(passwordAction, null);
  const error = state?.error ?? urlError;

  return (
    <div className="flex flex-col gap-6">
      {error ? (
        <p role="alert" className="rounded-card bg-error-bg p-4 text-error-ink">
          {login.errors[error]}
        </p>
      ) : null}
      <form action={googleAction}>
        <button type="submit" className={`${buttonClass.secondary} w-full`}>
          {login.google}
        </button>
      </form>
      <p className="text-center text-ink-muted">{login.or}</p>
      <form action={formAction} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <label htmlFor="email" className="text-sm font-semibold">
            {login.emailLabel}
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="username"
            required
            className={inputClass}
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="password" className="text-sm font-semibold">
            {login.passwordLabel}
          </label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            className={inputClass}
          />
        </div>
        <button
          type="submit"
          disabled={pending}
          aria-busy={pending}
          className={`${buttonClass.primary} w-full`}
        >
          {pending ? login.submitting : login.submit}
        </button>
      </form>
    </div>
  );
}
