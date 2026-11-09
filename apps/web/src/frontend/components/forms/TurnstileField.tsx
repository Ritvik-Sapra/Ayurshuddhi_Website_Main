"use client";

import { Turnstile, type TurnstileInstance } from "@marsidev/react-turnstile";
import { useImperativeHandle, useRef, useState, useSyncExternalStore, type Ref } from "react";
import { publicEnv } from "@/shared/publicEnv";

// Module-level so the widget is not re-rendered by a new object on every render.
const NORMAL = { size: "normal", action: "web-form" } as const;
// The normal widget is 300px wide; below ~350px (a 320px phone) the compact one fits.
const COMPACT = { size: "compact", action: "web-form" } as const;
const NARROW = "(max-width: 22rem)";

function subscribeNarrow(onChange: () => void) {
  const query = window.matchMedia(NARROW);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

export type TurnstileFieldHandle = {
  /** Clears the token and asks for a new one. Tokens are single-use: call this after every submit. */
  reset: () => void;
};

type TurnstileFieldProps = {
  /** Gets the token once the check passes, and "" when it expires, fails or is reset. */
  onToken: (token: string) => void;
  ref?: Ref<TurnstileFieldHandle>;
};

/**
 * Cloudflare Turnstile bot check (Managed mode: Cloudflare decides whether to show a challenge).
 * The parent keeps the token (for the JSON forms) and disables its submit button while it is
 * empty; the hidden `turnstileToken` input carries the same value for plain form posts.
 */
export function TurnstileField({ onToken, ref }: TurnstileFieldProps) {
  const widget = useRef<TurnstileInstance>(null);
  const [token, setToken] = useState("");
  // Not markup: only the size Cloudflare draws the widget at. Checked again after hydration.
  const narrow = useSyncExternalStore(
    subscribeNarrow,
    () => window.matchMedia(NARROW).matches,
    () => false,
  );

  function update(value: string) {
    setToken(value);
    onToken(value);
  }

  useImperativeHandle(ref, () => ({
    reset() {
      update("");
      widget.current?.reset();
    },
  }));

  return (
    // Reserves the widget's height so the form does not jump when it loads.
    <div className="min-h-16">
      <Turnstile
        ref={widget}
        siteKey={publicEnv.NEXT_PUBLIC_TURNSTILE_SITE_KEY}
        options={narrow ? COMPACT : NORMAL}
        onSuccess={update}
        onExpire={() => update("")}
        onError={() => update("")}
      />
      <input type="hidden" name="turnstileToken" value={token} />
    </div>
  );
}
