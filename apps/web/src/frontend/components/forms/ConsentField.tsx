import Link from "next/link";
import type { ComponentProps } from "react";
import { CheckboxField } from "@/frontend/components/forms/CheckboxField";
import { textLinkClass as linkClass } from "@/frontend/components/ui/FormField";
import { CONSENT_CHECKBOX, CONSENT_NOTICE, SIGNUP_AGREEMENT } from "@/frontend/content/legal";

type ConsentFieldProps = Omit<ComponentProps<typeof CheckboxField>, "children" | "id"> & {
  id: string;
};

/** The plain-language "How we use your information" box shown wherever people agree to the terms. */
function ConsentNotice({ id }: { id: string }) {
  return (
    <section
      aria-labelledby={`${id}-notice`}
      className="flex flex-col gap-2 rounded-sm bg-glass-strong px-4 py-4 text-small text-cream"
    >
      <h2 id={`${id}-notice`} className="font-sans text-body font-semibold">
        {CONSENT_NOTICE.title}
      </h2>
      <ul className="flex list-disc flex-col gap-1.5 pl-5">
        {CONSENT_NOTICE.points.map((point) => (
          <li key={point}>{point}</li>
        ))}
      </ul>
    </section>
  );
}

function PolicyLinks() {
  return (
    <>
      <Link
        href={CONSENT_CHECKBOX.termsHref}
        target="_blank"
        rel="noopener noreferrer"
        className={linkClass}
      >
        {CONSENT_CHECKBOX.termsLabel}
        <span className="sr-only"> (opens in a new tab)</span>
      </Link>
      {CONSENT_CHECKBOX.between}
      <Link
        href={CONSENT_CHECKBOX.privacyHref}
        target="_blank"
        rel="noopener noreferrer"
        className={linkClass}
      >
        {CONSENT_CHECKBOX.privacyLabel}
        <span className="sr-only"> (opens in a new tab)</span>
      </Link>
    </>
  );
}

/**
 * The consent block for Google sign-ups and for accepting again on the profile page: a
 * plain-language notice, then an UNTICKED checkbox. The forms start it unticked and never read its
 * value from the URL.
 */
export function ConsentField({ id, ...checkboxProps }: ConsentFieldProps) {
  return (
    <div className="flex flex-col gap-3">
      <ConsentNotice id={id} />
      <CheckboxField id={id} {...checkboxProps}>
        {CONSENT_CHECKBOX.before}
        <PolicyLinks />
        {CONSENT_CHECKBOX.after}
      </CheckboxField>
    </div>
  );
}

/**
 * The consent block for email sign-up: the same notice, then a line saying that creating the
 * account means agreeing to the terms. There is no checkbox; the agreement is recorded when the
 * member confirms their email.
 */
export function SignUpAgreement({ id }: { id: string }) {
  return (
    <div className="flex flex-col gap-3">
      <ConsentNotice id={id} />
      <p id={id} className="text-small text-cream/85">
        {SIGNUP_AGREEMENT.before}
        <PolicyLinks />
        {SIGNUP_AGREEMENT.after}
      </p>
    </div>
  );
}
