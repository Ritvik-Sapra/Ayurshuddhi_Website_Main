"use client";

import { CenteredCard } from "@/frontend/components/layout/CenteredCard";
import { errorPage } from "@/frontend/content/site";
import { buttonClass } from "@/frontend/lib/ui";

/**
 * The last-resort error page (the guard or the layout failed). What went wrong is logged on the
 * server (see instrumentation.ts); the visitor gets generic words and a reference to quote.
 */
export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <CenteredCard title={errorPage.title}>
      <p>{errorPage.body}</p>
      <button type="button" onClick={reset} className={`${buttonClass.primary} w-full`}>
        {errorPage.retry}
      </button>
      {error.digest ? (
        <p className="text-sm text-ink-muted">{errorPage.reference(error.digest)}</p>
      ) : null}
    </CenteredCard>
  );
}
