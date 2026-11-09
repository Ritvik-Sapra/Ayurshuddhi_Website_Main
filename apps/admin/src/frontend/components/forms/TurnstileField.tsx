"use client";

import { useEffect, useImperativeHandle, useRef, type Ref } from "react";

type TurnstileApi = {
  render: (
    container: HTMLElement,
    options: {
      sitekey: string;
      action: string;
      size: "flexible";
      callback: (token: string) => void;
      "expired-callback": () => void;
      "error-callback": () => void;
    },
  ) => string;
  reset: (widgetId: string) => void;
  remove: (widgetId: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const SCRIPT_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let scriptLoad: Promise<TurnstileApi> | undefined;

/** Loads Cloudflare's script once per page. A failed load can be retried by the next mount. */
function loadTurnstile(): Promise<TurnstileApi> {
  scriptLoad ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT_SRC;
    script.async = true;
    script.onload = () =>
      window.turnstile ? resolve(window.turnstile) : reject(new Error("Turnstile did not load"));
    script.onerror = () => {
      scriptLoad = undefined;
      reject(new Error("Turnstile did not load"));
    };
    document.head.append(script);
  });
  return scriptLoad;
}

export type TurnstileFieldHandle = {
  /** Clears the token and asks for a new one. Tokens are single-use: call this after every submit. */
  reset: () => void;
};

type TurnstileFieldProps = {
  siteKey: string;
  /** Gets the token once the check passes, and "" when it expires, fails or is reset. Keep it stable. */
  onToken: (token: string) => void;
  ref?: Ref<TurnstileFieldHandle>;
};

/**
 * Cloudflare Turnstile bot check (Managed mode), drawn without a library. The parent keeps the
 * token, sends it with the form and disables submit while it is empty.
 */
export function TurnstileField({ siteKey, onToken, ref }: TurnstileFieldProps) {
  const container = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | undefined>(undefined);

  useImperativeHandle(
    ref,
    () => ({
      reset() {
        onToken("");
        if (widgetId.current !== undefined) window.turnstile?.reset(widgetId.current);
      },
    }),
    [onToken],
  );

  useEffect(() => {
    let cancelled = false;
    loadTurnstile()
      .then((turnstile) => {
        if (cancelled || !container.current) return;
        widgetId.current = turnstile.render(container.current, {
          sitekey: siteKey,
          action: "staff-sign-in",
          size: "flexible",
          callback: onToken,
          "expired-callback": () => onToken(""),
          "error-callback": () => onToken(""),
        });
      })
      .catch(() => onToken(""));
    return () => {
      cancelled = true;
      if (widgetId.current !== undefined) window.turnstile?.remove(widgetId.current);
      widgetId.current = undefined;
    };
  }, [siteKey, onToken]);

  // Reserves the widget's height so the form does not jump when it loads.
  return <div ref={container} className="min-h-16" />;
}
