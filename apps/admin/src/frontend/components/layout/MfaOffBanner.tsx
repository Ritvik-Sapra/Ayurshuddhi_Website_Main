import { mfaOffBanner } from "@/frontend/content/common";

/**
 * A thin, permanent notice at the top of every admin page while two-factor sign-in is switched
 * off. Words, not just colour; there is no way to dismiss it. Not printed.
 */
export function MfaOffBanner() {
  return (
    <div role="note" className="border-b border-info-accent bg-info-bg text-info-ink print:hidden">
      <p className="mx-auto w-full max-w-page px-4 py-1 text-sm font-semibold sm:px-6">
        {mfaOffBanner}
      </p>
    </div>
  );
}
