import { AcceptConsentForm } from "@/frontend/components/forms/AcceptConsentForm";
import { WithdrawConsent } from "@/frontend/components/forms/WithdrawConsent";
import { ProfileCard } from "@/frontend/components/sections/profile/ProfileCard";
import { inlineActionClass } from "@/frontend/components/sections/profile/InlineAction";
import type { ProfileCopy } from "@/frontend/content/profile";
import { site } from "@/frontend/content/site";
import type { FormResult } from "@ayurshuddhi/shared/schemas/result";

export type ConsentState = "active" | "withdrawn" | "outdated" | "none";

export type ConsentHistoryEntry = {
  /** Display-ready date and time (clinic time). */
  date: string;
  /** ISO timestamp, for <time>. */
  iso: string;
  action: "granted" | "withdrawn";
  termsVersion: string;
  privacyVersion: string;
};

type ConsentSectionProps = {
  state: ConsentState;
  history: readonly ConsentHistoryEntry[];
  copy: ProfileCopy["consent"];
  withdrawAction: () => Promise<FormResult>;
  grantAction: (input: unknown) => Promise<FormResult>;
};

/**
 * The member's consent on /profile: current status, withdraw (one click plus confirm) or accept
 * again, the last 10 changes, and a link to ask for their data to be deleted.
 */
export function ConsentSection({
  state,
  history,
  copy,
  withdrawAction,
  grantAction,
}: ConsentSectionProps) {
  const deletionHref = `mailto:${site.email}?subject=${encodeURIComponent(copy.deletion.subject)}`;
  return (
    <ProfileCard id="profile-consent-heading" heading={copy.heading}>
      <p role="status" className="text-body">
        {copy.states[state]}
      </p>

      {state === "active" ? (
        <WithdrawConsent action={withdrawAction} copy={copy} />
      ) : (
        <AcceptConsentForm action={grantAction} copy={copy} />
      )}

      <div className="flex flex-col gap-3">
        <h3 className="text-h6">{copy.historyHeading}</h3>
        {history.length === 0 ? (
          <p className="text-small">{copy.historyEmpty}</p>
        ) : (
          <ul className="flex flex-col gap-2 text-small" aria-label={copy.historyHeading}>
            {history.map((entry) => (
              <li
                key={`${entry.iso}-${entry.action}`}
                className="flex flex-wrap justify-between gap-x-4 gap-y-1 border-t border-card-border pt-2"
              >
                <span>
                  <time dateTime={entry.iso}>{entry.date}</time>
                  {" · "}
                  <strong className="font-semibold">{copy.actionLabels[entry.action]}</strong>
                </span>
                <span className="text-cream/85">
                  {copy.versionLabels.terms} {entry.termsVersion} · {copy.versionLabels.privacy}{" "}
                  {entry.privacyVersion}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex flex-col gap-1">
        <a href={deletionHref} className={inlineActionClass}>
          {copy.deletion.label}
        </a>
        <p className="text-small text-cream/85">{copy.deletion.note}</p>
      </div>
    </ProfileCard>
  );
}
