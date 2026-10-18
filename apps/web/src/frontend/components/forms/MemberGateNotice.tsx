"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** Shown in place of a form's inputs when a visitor who is not registered tries to use it. */
export function MemberGateNotice() {
  const pathname = usePathname();
  const next = encodeURIComponent(pathname);
  return (
    <div role="alert" className="flex flex-col gap-2 rounded-sm bg-glass-strong p-4 text-cream">
      <p className="text-body">You need to be a registered user to send your details.</p>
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
