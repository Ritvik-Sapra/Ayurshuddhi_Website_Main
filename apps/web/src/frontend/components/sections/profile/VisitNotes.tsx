"use client";

import { useId, useRef } from "react";
import { inlineActionClass } from "@/frontend/components/sections/profile/InlineAction";
import type { PastVisit, ProfileCopy } from "@/frontend/content/profile";

type VisitNotesProps = {
  visit: PastVisit;
  copy: ProfileCopy["visitNotes"];
  /** The "View notes" button text. */
  triggerLabel: string;
};

const closeButtonClass =
  "inline-flex min-h-11 items-center justify-center rounded-sm bg-glass-strong px-5 text-small text-cream " +
  "transition-colors duration-150 hover:bg-cream/15";

/** "View notes": a native dialog with the visit's details and the notes the member wrote. */
export function VisitNotes({ visit, copy, triggerLabel }: VisitNotesProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const details = [
    { label: copy.detailLabels.date, value: visit.date },
    { label: copy.detailLabels.timeOfDay, value: visit.details.timeOfDay },
    { label: copy.detailLabels.consultation, value: visit.details.consultation },
    { label: copy.detailLabels.reference, value: visit.details.reference },
  ];

  return (
    <>
      <button
        type="button"
        onClick={() => dialogRef.current?.showModal()}
        aria-label={`${triggerLabel}: ${visit.title}, ${visit.date}`}
        className={inlineActionClass}
      >
        {triggerLabel}
      </button>
      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        className="m-auto w-full max-w-md rounded-sm bg-green-dark p-6 text-cream backdrop:bg-scrim"
      >
        <h2 id={titleId} className="text-h5">
          {copy.title}
        </h2>
        <p className="mt-1 text-body">{visit.title}</p>
        <dl className="mt-6 grid grid-cols-2 gap-x-4 gap-y-4">
          {details.map((detail) => (
            <div key={detail.label} className="flex min-w-0 flex-col gap-1">
              <dt className="text-small">{detail.label}</dt>
              <dd className="wrap-break-word text-body">{detail.value}</dd>
            </div>
          ))}
        </dl>
        <h3 className="mt-6 text-body-l">{copy.yourNotesHeading}</h3>
        {visit.details.notes ? (
          <p className="mt-2 whitespace-pre-wrap wrap-break-word text-body">
            {visit.details.notes}
          </p>
        ) : (
          <p className="mt-2 text-body">{copy.noNotes}</p>
        )}
        <div className="mt-6 flex justify-end">
          <button
            type="button"
            autoFocus
            onClick={() => dialogRef.current?.close()}
            className={closeButtonClass}
          >
            {copy.closeLabel}
          </button>
        </div>
      </dialog>
    </>
  );
}
