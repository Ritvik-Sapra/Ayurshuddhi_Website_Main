"use client";

import { CenteredCard } from "@/frontend/components/layout/CenteredCard";
import { errorPage } from "@/frontend/content/site";
import { buttonClass } from "@/frontend/lib/ui";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <CenteredCard title={errorPage.title}>
      <p>{errorPage.body}</p>
      <button type="button" onClick={reset} className={`${buttonClass.primary} w-full`}>
        {errorPage.retry}
      </button>
    </CenteredCard>
  );
}
