"use client";

import { useState } from "react";
import { Button } from "@/frontend/components/ui/Button";
import { textLinkClass } from "@/frontend/components/ui/FormField";
import type { BookPageContent } from "@/frontend/content/book";
import { bookingIcs, downloadFile } from "@/frontend/lib/calendar";
import { formatClinicDay, formatClinicRange, formatClinicWeekday } from "@ayurshuddhi/shared/dates";
import type { BookingConfirmation } from "@ayurshuddhi/shared/schemas/bookingRequest";

type SummaryProps = {
  serviceName: string;
  /** ISO timestamps. */
  startsAt: string;
  endsAt: string;
  content: BookPageContent;
};

/** "Tue 27 Oct 2026, 10:00 – 10:45 AM · General Consultation", then how to change it. */
export function BookingSummary({ serviceName, startsAt, endsAt, content }: SummaryProps) {
  const { changes } = content.summary;
  return (
    <div className="flex flex-col gap-1 rounded-sm bg-glass-strong px-4 py-4 text-cream">
      <p className="text-body">
        {formatClinicWeekday(startsAt)} {formatClinicDay(startsAt)},{" "}
        {formatClinicRange(startsAt, endsAt)} · {serviceName}
      </p>
      <p className="text-small">
        {changes.before}
        <a href={content.clinic.phoneHref} className={textLinkClass}>
          {content.clinic.phone}
        </a>
        {changes.after}
      </p>
    </div>
  );
}

const copyButtonClass =
  "inline-flex min-h-11 items-center rounded-sm bg-glass-strong px-4 text-small text-cream " +
  "transition-colors duration-150 hover:bg-cream/15";

type BookingConfirmedProps = {
  booking: BookingConfirmation;
  content: BookPageContent;
  signedIn: boolean;
  onAnother: () => void;
};

/** The screen after a booking: reference (with Copy), the summary and Add to calendar. */
export function BookingConfirmed({ booking, content, signedIn, onAnother }: BookingConfirmedProps) {
  const { confirmation, calendar } = content;
  const [copied, setCopied] = useState(false);

  return (
    <div role="status" className="flex flex-col gap-6 text-cream">
      <p className="text-h5">{confirmation.title}</p>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <p className="text-body-l">
          {confirmation.referenceLabel}:{" "}
          <strong className="font-semibold tracking-wide">{booking.reference}</strong>
        </p>
        <button
          type="button"
          aria-label={copied ? confirmation.copied : confirmation.copyLabel}
          className={copyButtonClass}
          onClick={() =>
            navigator.clipboard.writeText(booking.reference).then(
              () => setCopied(true),
              () => setCopied(false),
            )
          }
        >
          {copied ? confirmation.copied : confirmation.copy}
        </button>
      </div>
      <BookingSummary
        serviceName={booking.serviceName}
        startsAt={booking.startsAt}
        endsAt={booking.endsAt}
        content={content}
      />
      <p className="text-body">{confirmation.note}</p>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <Button
          onClick={() =>
            downloadFile(
              `ayurshuddhi-${booking.reference}.ics`,
              bookingIcs({
                ...calendar,
                reference: booking.reference,
                startsAt: booking.startsAt,
                endsAt: booking.endsAt,
              }),
              "text/calendar;charset=utf-8",
            )
          }
        >
          {confirmation.calendarLabel}
        </Button>
        {signedIn ? <Button href="/profile">{confirmation.profileLabel}</Button> : null}
        <button
          type="button"
          className="link-underline min-h-11 text-small text-accent-soft"
          onClick={onAnother}
        >
          {confirmation.anotherLabel}
        </button>
      </div>
    </div>
  );
}
