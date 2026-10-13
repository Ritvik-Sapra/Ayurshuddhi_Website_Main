import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { signOutAction } from "@/backend/actions/auth";
import { getCurrentMember } from "@/backend/services/profile";
import { getProfilePage } from "@/frontend/content";
import type { ProfileData } from "@/frontend/content/profile";
import { ProfileContent } from "@/frontend/components/sections/profile/ProfileContent";
import { ProfileHero } from "@/frontend/components/sections/profile/ProfileHero";
import { BackButton } from "@/frontend/components/ui/BackButton";
import { MenuBotanicals } from "@/frontend/components/ui/MenuBotanicals";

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

/** Profile page (Figma: Profile, desktop and mobile). The signed-in member's own row; bookings stay empty for now. */
export default async function ProfilePage() {
  const [profilePage, member] = await Promise.all([getProfilePage(), getCurrentMember()]);
  if (!member) redirect("/login?next=%2Fprofile");
  if (!member.isComplete) redirect("/signup?complete=1&next=%2Fprofile");

  const profile: ProfileData = {
    name: member.fullName ?? member.email ?? "",
    email: member.email ?? "",
    phone: member.phone ?? "",
    avatarUrl: member.avatarUrl?.startsWith("https://") ? member.avatarUrl : null,
    memberSince: formatMemberSince(member.createdAt),
    // TODO(backend): load the member's bookings, filtered by member.id.
    upcoming: [],
    past: [],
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
      <ProfileContent profile={profile} copy={profilePage} signOutAction={signOutAction} />
    </div>
  );
}
