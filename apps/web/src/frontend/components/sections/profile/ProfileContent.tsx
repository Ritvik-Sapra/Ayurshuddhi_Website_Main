import type { ReactNode } from "react";
import { PastVisits } from "@/frontend/components/sections/profile/PastVisits";
import { ProfileDetailsCard } from "@/frontend/components/sections/profile/ProfileDetailsCard";
import { UpcomingConsultations } from "@/frontend/components/sections/profile/UpcomingConsultations";
import type { ProfileCopy, ProfileData } from "@/frontend/content/profile";
import type { FormResult } from "@ayurshuddhi/shared/schemas/result";

type ProfileContentProps = {
  profile: ProfileData;
  copy: ProfileCopy;
  signOutAction: () => Promise<void>;
  updateDetailsAction: (input: unknown) => Promise<FormResult>;
  /** The consent card, under the details card. */
  consent: ReactNode;
};

/**
 * Figma: Profile content. The cards over the page backdrop: stacked on mobile
 * (details, consent, upcoming, past), details and consent on the left and bookings on the right
 * from `lg`.
 */
export function ProfileContent({
  profile,
  copy,
  signOutAction,
  updateDetailsAction,
  consent,
}: ProfileContentProps) {
  return (
    <section className="relative">
      <div className="relative mx-auto grid max-w-[1440px] gap-6 px-6 py-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,8fr)] lg:items-start lg:gap-12 lg:py-30 xl:grid-cols-[32.5rem_minmax(0,1fr)]">
        <div className="flex flex-col gap-6 lg:gap-12">
          <ProfileDetailsCard
            profile={profile}
            copy={copy.details}
            editCopy={copy.edit}
            signOutAction={signOutAction}
            updateDetailsAction={updateDetailsAction}
          />
          {consent}
        </div>
        <div className="flex flex-col gap-6 lg:gap-12">
          <UpcomingConsultations
            bookings={profile.upcoming}
            copy={copy.upcoming}
            statusLabels={copy.statusLabels}
            unavailable={profile.bookingsUnavailable}
          />
          <PastVisits
            visits={profile.past}
            copy={copy.past}
            notesCopy={copy.visitNotes}
            unavailable={profile.bookingsUnavailable}
          />
        </div>
      </div>
    </section>
  );
}
