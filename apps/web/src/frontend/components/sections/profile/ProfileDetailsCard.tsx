import { EditDetailsDialog } from "@/frontend/components/forms/EditDetailsDialog";
import { Avatar } from "@/frontend/components/ui/Avatar";
import { inlineActionClass } from "@/frontend/components/sections/profile/InlineAction";
import { ProfileCard } from "@/frontend/components/sections/profile/ProfileCard";
import type { ProfileCopy, ProfileData } from "@/frontend/content/profile";
import { formatIndianMobile } from "@ayurshuddhi/shared/schemas/phone";
import type { FormResult } from "@ayurshuddhi/shared/schemas/result";

type ProfileDetailsCardProps = {
  profile: ProfileData;
  copy: ProfileCopy["details"];
  editCopy: ProfileCopy["edit"];
  /** Server Actions, passed in from the page so this layer never imports the backend. */
  signOutAction: () => Promise<void>;
  updateDetailsAction: (input: unknown) => Promise<FormResult>;
};

/** Figma: Your details. The member's contact details with Edit Details and Log out. */
export function ProfileDetailsCard({
  profile,
  copy,
  editCopy,
  signOutAction,
  updateDetailsAction,
}: ProfileDetailsCardProps) {
  const fields = [
    { label: copy.labels.name, value: profile.name },
    { label: copy.labels.email, value: profile.email },
    { label: copy.labels.phone, value: formatIndianMobile(profile.phone) },
    { label: copy.labels.memberSince, value: profile.memberSince },
  ];
  return (
    <ProfileCard id="profile-details-heading" heading={copy.heading}>
      <Avatar
        avatarUrl={profile.avatarUrl}
        fullName={profile.name}
        email={profile.email}
        className="size-16 text-h5"
      />
      <dl className="flex flex-col gap-6">
        {fields.map((field) => (
          <div key={field.label} className="flex flex-col gap-1">
            <dt className="text-small">{field.label}</dt>
            <dd className="wrap-break-word text-body">{field.value}</dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <EditDetailsDialog
          action={updateDetailsAction}
          initial={{ fullName: profile.name, phone: profile.phone }}
          email={profile.email}
          triggerLabel={copy.editLabel}
          copy={editCopy}
        />
        <form action={signOutAction}>
          <button type="submit" className={inlineActionClass}>
            {copy.logOutLabel}
          </button>
        </form>
      </div>
    </ProfileCard>
  );
}
