"use client";

import Image from "next/image";
import { useActionState, useState, useTransition } from "react";
import type { MfaEnrollResult, MfaVerifyState } from "@ayurshuddhi/shared/schemas/mfa";
import { mfaPage } from "@/frontend/content/mfa";
import { buttonClass } from "@/frontend/lib/ui";

const inputClass =
  "min-h-11 w-full rounded-card border border-ink-muted bg-canvas px-4 text-center font-mono text-lg tracking-widest text-ink";

function CodeField({ id }: { id: string }) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-semibold">
        {mfaPage.codeLabel}
      </label>
      <input
        id={id}
        name="code"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]{6}"
        maxLength={6}
        required
        className={inputClass}
      />
    </div>
  );
}

function ErrorLine({ error }: { error: keyof typeof mfaPage.errors | null | undefined }) {
  return error ? (
    <p role="alert" className="rounded-card bg-error-bg p-4 text-error-ink">
      {mfaPage.errors[error]}
    </p>
  ) : null;
}

/** An admin who already has an authenticator: just the code. */
export function MfaChallengeForm({
  action,
  next,
}: {
  action: (previous: MfaVerifyState, formData: FormData) => Promise<MfaVerifyState>;
  next: string;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <form action={formAction} className="flex flex-col gap-4">
      <p className="text-ink-muted">{mfaPage.challenge.intro}</p>
      <ErrorLine error={state?.error} />
      <input type="hidden" name="next" value={next} />
      <CodeField id="mfa-code" />
      <button
        type="submit"
        disabled={pending}
        aria-busy={pending}
        className={`${buttonClass.primary} w-full`}
      >
        {pending ? mfaPage.submitting : mfaPage.submit}
      </button>
    </form>
  );
}

/** An admin with no authenticator yet: scan the QR code (or type the key), then confirm with a code. */
export function MfaEnrollForm({
  startAction,
  confirmAction,
  next,
}: {
  startAction: () => Promise<MfaEnrollResult>;
  confirmAction: (factorId: string, code: string, next: string) => Promise<MfaVerifyState>;
  next: string;
}) {
  const [enrollment, setEnrollment] = useState<Extract<MfaEnrollResult, { ok: true }> | null>(null);
  const [error, setError] = useState<keyof typeof mfaPage.errors | null>(null);
  const [pending, start] = useTransition();

  if (!enrollment) {
    return (
      <div className="flex flex-col gap-4">
        <p className="text-ink-muted">{mfaPage.enroll.intro}</p>
        <ErrorLine error={error} />
        <button
          type="button"
          disabled={pending}
          aria-busy={pending}
          className={`${buttonClass.primary} w-full`}
          onClick={() =>
            start(async () => {
              const result = await startAction();
              if (result.ok) {
                setError(null);
                setEnrollment(result);
              } else setError(result.error);
            })
          }
        >
          {pending ? mfaPage.enroll.starting : mfaPage.enroll.start}
        </button>
      </div>
    );
  }

  return (
    <form
      className="flex flex-col gap-4"
      action={(formData) =>
        start(async () => {
          const result = await confirmAction(
            enrollment.factorId,
            String(formData.get("code") ?? ""),
            next,
          );
          // On success the action redirects; getting here means it did not work.
          if (result) setError(result.error);
        })
      }
    >
      <p className="text-ink-muted">{mfaPage.enroll.scan}</p>
      <Image
        src={enrollment.qrCode}
        alt={mfaPage.enroll.qrAlt}
        width={192}
        height={192}
        unoptimized
        className="self-center rounded-card border border-border"
      />
      <p className="text-sm text-ink-muted">{mfaPage.enroll.manual}</p>
      <code className="break-all rounded-card bg-surface p-3 font-mono text-sm">
        {enrollment.secret}
      </code>
      <p className="text-ink-muted">{mfaPage.enroll.codeHelp}</p>
      <ErrorLine error={error} />
      <CodeField id="mfa-enroll-code" />
      <button
        type="submit"
        disabled={pending}
        aria-busy={pending}
        className={`${buttonClass.primary} w-full`}
      >
        {pending ? mfaPage.submitting : mfaPage.submit}
      </button>
    </form>
  );
}
