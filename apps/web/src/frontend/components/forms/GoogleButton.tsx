"use client";

import { useState } from "react";
import { GoogleIcon } from "@/frontend/components/ui/icons";

type GoogleButtonProps = {
  label: string;
  errorMessage: string;
  /** Safe path to continue to after signing in (validated again by /auth/callback). */
  next: string;
  googleAction: (next: string) => Promise<string | null>;
};

/** "Continue with Google": starts the Supabase OAuth redirect; /auth/callback finishes the sign-in. */
export function GoogleButton({ label, errorMessage, next, googleAction }: GoogleButtonProps) {
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function onClick() {
    setPending(true);
    setFailed(false);
    try {
      const url = await googleAction(next);
      if (url) {
        window.location.assign(url);
        return;
      }
    } catch {
      // The form shows the same failure for Auth and network errors.
    }
    setFailed(true);
    setPending(false);
  }

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={onClick}
        disabled={pending}
        aria-busy={pending}
        className="inline-flex min-h-11 w-full items-center justify-center gap-3 rounded-sm bg-glass-strong px-6 py-3 text-small text-cream transition-colors duration-150 hover:bg-cream/15 disabled:pointer-events-none disabled:opacity-60"
      >
        <GoogleIcon />
        {label}
      </button>
      {failed ? (
        <p role="alert" className="text-small text-error">
          {errorMessage}
        </p>
      ) : null}
    </div>
  );
}
