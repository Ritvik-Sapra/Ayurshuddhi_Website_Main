"use client";

import { useActionState, useRef, useState } from "react";
import {
  TurnstileField,
  type TurnstileFieldHandle,
} from "@/frontend/components/forms/TurnstileField";
import { login } from "@/frontend/content/login";
import { buttonClass } from "@/frontend/lib/ui";

type LoginFormProps = {
  /** Server action: email + password sign-in. */
  passwordAction: (
    previous: { error: "invalid" | "failed" | "bot" | "limited" | "unavailable" } | null,
    formData: FormData,
  ) => Promise<{ error: "invalid" | "failed" | "bot" | "limited" | "unavailable" } | null>;
  /** Server action: starts the Google redirect. */
  googleAction: () => Promise<void>;
  /** An error carried back in the URL (a failed Google or callback round trip). */
  urlError: "auth" | "google" | "unavailable" | null;
  /** Where to go after signing in: a safe same-site path (checked again by the action). */
  next: string;
  /** Cloudflare Turnstile site key for the bot check. */
  turnstileSiteKey: string;
};

const inputClass =
  "min-h-11 w-full rounded-card border border-ink-muted bg-canvas px-4 text-base text-ink";

/** Google button and email/password form. There is no sign-up. */
export function LoginForm({
  passwordAction,
  googleAction,
  urlError,
  next,
  turnstileSiteKey,
}: LoginFormProps) {
  const [state, formAction, pending] = useActionState(passwordAction, null);
  const [token, setToken] = useState("");
  const turnstile = useRef<TurnstileFieldHandle>(null);
  const error = state?.error ?? urlError;

  function submit(formData: FormData) {
    formAction(formData);
    // The token in formData is spent by this request: get a new one now, so a retry has one.
    turnstile.current?.reset();
  }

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
      <form action={submit} className="flex flex-col gap-4">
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
        <TurnstileField ref={turnstile} siteKey={turnstileSiteKey} onToken={setToken} />
        <input type="hidden" name="turnstileToken" value={token} />
        <input type="hidden" name="next" value={next} />
        <button
          type="submit"
          disabled={pending || !token}
          aria-busy={pending}
          className={`${buttonClass.primary} w-full`}
        >
          {pending ? login.submitting : login.submit}
        </button>
      </form>
    </div>
  );
}
