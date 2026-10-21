import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { signOutAction } from "@/backend/actions/auth";
import { grantConsentAction, withdrawConsentAction } from "@/backend/actions/consent";
import { updateProfileDetailsAction } from "@/backend/actions/profile";
import { dbErrorCode } from "@ayurshuddhi/db/errors";
import { getConsentHistory, isActiveConsent } from "@/backend/services/consent";
import { getMemberBookings } from "@/backend/services/memberBookings";
import { getCurrentMember } from "@/backend/services/profile";
import { getProfilePage } from "@/frontend/content";
import type { ProfileData } from "@/frontend/content/profile";
import {
  ConsentSection,
  type ConsentState,
} from "@/frontend/components/sections/profile/ConsentSection";
import { ProfileContent } from "@/frontend/components/sections/profile/ProfileContent";
import { ProfileHero } from "@/frontend/components/sections/profile/ProfileHero";
import { BackButton } from "@/frontend/components/ui/BackButton";
import { MenuBotanicals } from "@/frontend/components/ui/MenuBotanicals";
import { toPastVisits, toUpcomingBookings } from "@/frontend/lib/profileBookings";
import { CLINIC_TIME_ZONE } from "@ayurshuddhi/shared/constants";

export const metadata: Metadata = {
  title: "Your Profile",
  description:
    "Your AyurshuddhiWellness portal: upcoming consultations, past visits and your details in one place.",
  alternates: { canonical: "/profile" },
  robots: { index: false, follow: true },
};

/** "June 2025" from a Postgres timestamp; empty when it is missing or unreadable. */
function formatMemberSince(createdAt: string | null): string {
  const date = createdAt ? new Date(createdAt) : null;
  if (!date || Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
}

/** "14 Oct 2026, 3:05 pm" in clinic time (the consent history). */
function formatWhen(iso: string): string {
  return new Date(iso).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: CLINIC_TIME_ZONE,
  });
}

/** Profile page (Figma: Profile, desktop and mobile). The signed-in member's own row, consent history and bookings. */
export default async function ProfilePage() {
  const [profilePage, member] = await Promise.all([getProfilePage(), getCurrentMember()]);
  // Only a session is needed: a member who withdrew consent comes here to accept again.
  if (!member) redirect("/login?next=%2Fprofile");

  // member.id comes from the verified session (getCurrentMember), never from the request.
  const [history, bookings] = await Promise.all([
    getConsentHistory(member.id, 10),
    getMemberBookings(member.id).catch((error: unknown) => {
      // Code only: the page still renders, with a notice in place of the booking lists.
      console.error("[profile] bookings failed:", dbErrorCode(error) ?? "unknown");
      return null;
    }),
  ]);
  const latest = history[0] ?? null;
  const consentState: ConsentState = !latest
    ? "none"
    : isActiveConsent(latest)
      ? "active"
      : latest.action === "withdrawn"
        ? "withdrawn"
        : "outdated";

  const profile: ProfileData = {
    name: member.fullName ?? member.email ?? "",
    email: member.email ?? "",
    phone: member.phone ?? "",
    avatarUrl: member.avatarUrl?.startsWith("https://") ? member.avatarUrl : null,
    memberSince: formatMemberSince(member.createdAt),
    upcoming: bookings ? toUpcomingBookings(bookings.upcoming, profilePage) : [],
    past: bookings ? toPastVisits(bookings.past, profilePage) : [],
    bookingsUnavailable: bookings === null,
  };
  return (
    <div className="relative isolate bg-green-dark">
      <MenuBotanicals />
      <div className="absolute left-6 top-(--nav-height) z-10">
        <BackButton />
      </div>
      <ProfileHero
        eyebrow={profilePage.eyebrow}
        welcome={profilePage.welcome}
        name={profile.name}
        intro={profilePage.intro}
      />
      <ProfileContent
        profile={profile}
        copy={profilePage}
        signOutAction={signOutAction}
        updateDetailsAction={updateProfileDetailsAction}
        consent={
          <ConsentSection
            state={consentState}
            history={history.map((entry) => ({
              date: formatWhen(entry.createdAt),
              iso: new Date(entry.createdAt).toISOString(),
              action: entry.action,
              termsVersion: entry.termsVersion,
              privacyVersion: entry.privacyVersion,
            }))}
            copy={profilePage.consent}
            withdrawAction={withdrawConsentAction}
            grantAction={grantConsentAction}
          />
        }
      />
    </div>
  );
}
