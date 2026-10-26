"use client";

import { errorPage } from "@/frontend/content/site";
import { buttonClass } from "@/frontend/lib/ui";

/**
 * The error boundary for the pages inside the admin group. It sits below the layout, so the header,
 * tabs and sign-out stay on screen when a page fails. Only a failure of the guard or the layout
 * falls through to the root error page.
 */
export default function AdminPageError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <section role="alert" className="flex flex-col gap-4">
      <h1 className="text-title font-semibold">{errorPage.title}</h1>
      <p>{errorPage.body}</p>
      <button type="button" onClick={reset} className={`${buttonClass.primary} w-full sm:w-fit`}>
        {errorPage.retry}
      </button>
      {error.digest ? (
        <p className="text-sm text-ink-muted">{errorPage.reference(error.digest)}</p>
      ) : null}
    </section>
  );
}
