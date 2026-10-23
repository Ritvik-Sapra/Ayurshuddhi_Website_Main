"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type SyntheticEvent } from "react";
import { useMember } from "@/frontend/components/layout/MemberProvider";
import { completeProfileHref } from "@/frontend/lib/completeProfileHref";

/**
 * Gate for forms that need a registered member. Logged out: focus and clicks inside the form are
 * intercepted and a notice is offered instead. Signed in but not yet usable (profile incomplete,
 * or consent missing, withdrawn or outdated): sends the member to sort that out, then back here.
 */
export function useMemberGate() {
  const { member, loading } = useMember();
  const router = useRouter();
  const [notice, setNotice] = useState(false);
  const blocked = !loading && !member;

  useEffect(() => {
    if (member && (!member.profileComplete || !member.hasConsent)) {
      router.replace(
        completeProfileHref(
          window.location.pathname + window.location.search + window.location.hash,
        ),
      );
    }
  }, [member, router]);

  function intercept(event: SyntheticEvent) {
    if (!blocked) return;
    event.preventDefault();
    event.stopPropagation();
    (event.target as HTMLElement).blur();
    setNotice(true);
  }

  return {
    blocked,
    notice,
    showNotice: () => setNotice(true),
    /** Spread onto the <form>: capture-phase handlers run before any field sees the event. */
    captureProps: { onFocusCapture: intercept, onClickCapture: intercept },
  };
}
