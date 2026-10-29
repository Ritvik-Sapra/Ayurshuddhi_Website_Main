"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { memberGate } from "@/frontend/content/memberGate";

/**
 * Shown in place of a form's inputs when a visitor who is not registered tries to use it. `next` is
 * where log in / sign up return to (default: this page's path); /book passes its path with its
 * query string so a preselected service and date survive the round trip.
 */
export function MemberGateNotice({
  next: returnTo,
  message = memberGate.contact,
}: {
  next?: string;
  message?: string;
}) {
  const pathname = usePathname();
  const next = encodeURIComponent(returnTo ?? pathname);
  return (
    <div role="alert" className="flex flex-col gap-2 rounded-sm bg-glass-strong p-4 text-cream">
      <p className="text-body text-error">{message}</p>
      <p className="flex flex-wrap gap-x-6 text-small">
        <Link href={`/login?next=${next}`} className="link-underline py-2">
          Log in
        </Link>
        <Link href={`/signup?next=${next}`} className="link-underline py-2">
          Create account
        </Link>
      </p>
    </div>
  );
}
