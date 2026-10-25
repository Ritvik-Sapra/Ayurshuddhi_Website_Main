"use client";

import { useActionState, useId, useState } from "react";
import Link from "next/link";
import { bookingDetail } from "@/frontend/content/bookings";
import { buttonClass } from "@/frontend/lib/ui";
import { LIMITS } from "@ayurshuddhi/shared/schemas/limits";
import type { AdminActionResult } from "@ayurshuddhi/shared/schemas/adminBooking";

const { actions } = bookingDetail;

type Props = {
  bookingId: string;
  reference: string;
  /** Server Action (updateBookingStatusAction). */
  action: (previous: AdminActionResult | null, formData: FormData) => Promise<AdminActionResult>;
};

/** Completed, no-show and cancel-with-reason for a confirmed booking. The server decides what is allowed. */
export function BookingActions({ bookingId, reference, action }: Props) {
  const [result, formAction, pending] = useActionState(action, null);
  const [reason, setReason] = useState("");
  const reasonId = useId();

  return (
    <section className="rounded-card border border-border p-6">
      <h2 className="mb-4 text-lg font-semibold">{actions.heading}</h2>
      <div className="flex flex-col gap-4">
        <form action={formAction} className="flex flex-col gap-2 sm:flex-row">
          <input type="hidden" name="bookingId" value={bookingId} />
          <button
            type="submit"
            name="status"
            value="completed"
            disabled={pending}
            className={`${buttonClass.primary} w-full sm:w-auto`}
          >
            {actions.completed}
          </button>
          <button
            type="submit"
            name="status"
            value="no_show"
            disabled={pending}
            className={`${buttonClass.secondary} w-full sm:w-auto`}
          >
            {actions.noShow}
          </button>
        </form>
        <details>
          <summary className="flex min-h-11 cursor-pointer items-center underline">
            {actions.cancel}
          </summary>
          <form action={formAction} className="mt-2 flex flex-col gap-2">
            <input type="hidden" name="bookingId" value={bookingId} />
            <input type="hidden" name="status" value="cancelled" />
            <label htmlFor={reasonId} className="text-sm font-semibold">
              {actions.reasonLabel}
            </label>
            <textarea
              id={reasonId}
              name="reason"
              rows={2}
              maxLength={LIMITS.CANCEL_REASON}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              className="w-full rounded-card border border-ink-muted bg-canvas px-4 py-2 text-base text-ink"
            />
            <p className="text-right text-sm text-ink-muted">
              {reason.trim().length} / {LIMITS.CANCEL_REASON}
            </p>
            <button
              type="submit"
              disabled={pending}
              aria-label={`${actions.confirmCancel}: ${reference}`}
              className={`${buttonClass.secondary} w-full sm:w-auto`}
            >
              {actions.confirmCancel}
            </button>
          </form>
        </details>
      </div>
      <p role="status" className="mt-4 text-sm">
        {pending ? actions.saving : (result?.message ?? "")}
        {result?.code === "mfa_required" ? (
          <>
            {" "}
            <Link href="/mfa" className="underline">
              {actions.mfaLink}
            </Link>
          </>
        ) : null}
      </p>
    </section>
  );
}
