"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import type { ProfileCopy } from "@/frontend/content/profile";
import type { FormResult } from "@ayurshuddhi/shared/schemas/result";

type WithdrawConsentProps = {
  action: () => Promise<FormResult>;
  copy: ProfileCopy["consent"];
};

const buttonClass =
  "inline-flex min-h-11 items-center justify-center rounded-sm px-5 text-small transition-colors duration-150 disabled:pointer-events-none disabled:opacity-60";

/** "Withdraw consent": one click opens a native confirm dialog, one more withdraws. */
export function WithdrawConsent({ action, copy }: WithdrawConsentProps) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    setPending(true);
    setError(null);
    const result = await action().catch(() => null);
    setPending(false);
    if (!result?.ok) {
      setError(result?.message ?? copy.errorMessage);
      return;
    }
    dialogRef.current?.close();
    // Re-renders the section from the database: it now shows the withdrawn state.
    router.refresh();
  }

  return (
    <>
      <button
        type="button"
        onClick={() => dialogRef.current?.showModal()}
        className={`${buttonClass} w-fit bg-glass-strong text-cream hover:bg-cream/15`}
      >
        {copy.withdrawLabel}
      </button>
      <dialog
        ref={dialogRef}
        aria-labelledby="withdraw-consent-title"
        aria-describedby="withdraw-consent-body"
        className="m-auto max-w-md rounded-sm bg-green-dark p-6 text-cream backdrop:bg-scrim"
      >
        <h2 id="withdraw-consent-title" className="text-h5">
          {copy.withdrawDialog.title}
        </h2>
        <p id="withdraw-consent-body" className="mt-3 text-body">
          {copy.withdrawDialog.body}
        </p>
        {error ? (
          <p role="alert" className="mt-3 text-small text-accent-soft">
            {error}
          </p>
        ) : null}
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <button
            type="button"
            autoFocus
            onClick={() => dialogRef.current?.close()}
            className={`${buttonClass} bg-glass-strong text-cream hover:bg-cream/15`}
          >
            {copy.withdrawDialog.cancelLabel}
          </button>
          <button
            type="button"
            onClick={confirm}
            disabled={pending}
            aria-busy={pending}
            className={`${buttonClass} bg-cream font-semibold text-green-dark hover:bg-accent-soft`}
          >
            {copy.withdrawDialog.confirmLabel}
          </button>
        </div>
      </dialog>
    </>
  );
}
