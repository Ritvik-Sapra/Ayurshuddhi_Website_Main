"use client";

import { useActionState, useId } from "react";
import { CountedTextarea } from "@/frontend/components/ui/CountedTextarea";
import type { AdminPageContent } from "@/frontend/content/admin";
import type { AdminActionResult } from "@ayurshuddhi/shared/schemas/adminBooking";
import { LIMITS } from "@ayurshuddhi/shared/schemas/limits";

type AdminBookingActionsProps = {
  bookingId: string;
  /** For the buttons' accessible names, e.g. "AB12CD34". */
  reference: string;
  copy: AdminPageContent["actions"];
  action: (previous: AdminActionResult | null, formData: FormData) => Promise<AdminActionResult>;
};

const buttonClass =
  "inline-flex min-h-11 items-center rounded-sm bg-glass-strong px-3 text-small text-cream " +
  "transition-colors duration-150 hover:bg-cream/15 disabled:opacity-60";

/**
 * Mark a confirmed booking completed or no-show, or cancel it with an optional reason. Two
 * separate forms, so pressing Enter in the reason box can only ever cancel.
 */
export function AdminBookingActions({
  bookingId,
  reference,
  copy,
  action,
}: AdminBookingActionsProps) {
  const [result, formAction, pending] = useActionState(action, null);
  const reasonId = useId();

  return (
    <div className="flex flex-col gap-2">
      <form action={formAction} className="flex flex-wrap gap-2">
        <input type="hidden" name="bookingId" value={bookingId} />
        <button
          type="submit"
          name="status"
          value="completed"
          disabled={pending}
          aria-label={`${copy.completed}: ${reference}`}
          className={buttonClass}
        >
          {copy.completed}
        </button>
        <button
          type="submit"
          name="status"
          value="no_show"
          disabled={pending}
          aria-label={`${copy.no_show}: ${reference}`}
          className={buttonClass}
        >
          {copy.no_show}
        </button>
      </form>
      <details>
        <summary className="flex min-h-11 cursor-pointer items-center text-small text-accent-soft">
          {copy.cancel}
        </summary>
        <form action={formAction} className="mt-2 flex flex-col gap-2">
          <input type="hidden" name="bookingId" value={bookingId} />
          <input type="hidden" name="status" value="cancelled" />
          <label htmlFor={reasonId} className="text-small text-cream">
            {copy.reasonLabel}
          </label>
          <CountedTextarea
            id={reasonId}
            name="reason"
            max={LIMITS.CANCEL_REASON}
            rows={2}
            className="min-h-11 rounded-sm bg-glass-strong px-3 py-2 text-body text-white md:text-small"
          />
          <button
            type="submit"
            disabled={pending}
            aria-label={`${copy.confirmCancel}: ${reference}`}
            className={buttonClass}
          >
            {copy.confirmCancel}
          </button>
        </form>
      </details>
      <p role="status" className="text-small text-accent-soft">
        {pending ? copy.saving : (result?.message ?? "")}
      </p>
    </div>
  );
}
