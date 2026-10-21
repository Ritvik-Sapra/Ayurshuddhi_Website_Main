import { BookingRow } from "@/frontend/components/cards/BookingRow";
import { ProfileCard } from "@/frontend/components/sections/profile/ProfileCard";
import { VisitNotes } from "@/frontend/components/sections/profile/VisitNotes";
import type { PastVisit, ProfileCopy } from "@/frontend/content/profile";

type PastVisitsProps = {
  visits: readonly PastVisit[];
  copy: ProfileCopy["past"];
  notesCopy: ProfileCopy["visitNotes"];
  /** The bookings could not be loaded: say so instead of showing an empty list. */
  unavailable: boolean;
};

/** Figma: Past visits. Past bookings with their outcome and a View notes action. */
export function PastVisits({ visits, copy, notesCopy, unavailable }: PastVisitsProps) {
  return (
    <ProfileCard id="profile-past-heading" heading={copy.heading}>
      {unavailable ? (
        <p className="text-body">{copy.loadError}</p>
      ) : visits.length > 0 ? (
        <ul className="flex flex-col gap-6">
          {visits.map((visit) => (
            <BookingRow
              key={visit.id}
              title={visit.title}
              meta={`${visit.date} · ${visit.statusLabel}`}
              actions={
                <VisitNotes visit={visit} copy={notesCopy} triggerLabel={copy.viewNotesLabel} />
              }
            />
          ))}
        </ul>
      ) : (
        <p className="text-body">{copy.emptyMessage}</p>
      )}
    </ProfileCard>
  );
}
