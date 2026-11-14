"use client";

import { usePathname } from "next/navigation";
import type { MemberEligibility } from "@ayurshuddhi/shared/memberEligibility";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

export type Member = {
  fullName: string | null;
  email: string | null;
  avatarUrl: string | null;
  /** Authoritative state returned by /api/me; refreshed after account changes. */
  eligibility: MemberEligibility;
};

type MemberState = { member: Member | null; loading: boolean };

const MemberContext = createContext<MemberState>({ member: null, loading: true });

const MEMBER_CHANGED = "member:changed";

/** Tells the provider the signed-in member's details changed (e.g. a new name): ask /api/me again. */
export function notifyMemberChanged() {
  window.dispatchEvent(new Event(MEMBER_CHANGED));
}

/** Pages where signing in or out changes who the visitor is: re-ask /api/me after landing on them. */
const ACCOUNT_PATHS = new Set(["/login", "/signup", "/profile"]);

/**
 * Asks /api/me who is signed in once the page has loaded (and again on the account pages), so
 * the rest of the site can stay static: nothing here reads cookies on the server.
 */
export function MemberProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [state, setState] = useState<MemberState>({ member: null, loading: true });
  const lastVersion = useRef(-1);
  const pending = useRef<AbortController | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const onChanged = () => setVersion((current) => current + 1);
    window.addEventListener(MEMBER_CHANGED, onChanged);
    return () => window.removeEventListener(MEMBER_CHANGED, onChanged);
  }, []);

  useEffect(() => {
    if (lastVersion.current === version && !ACCOUNT_PATHS.has(pathname)) return;
    lastVersion.current = version;
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    fetch("/api/me", { cache: "no-store", signal: controller.signal })
      // Signed out is 200 `{ user: null }`; anything else that isn't ok is treated the same way.
      .then(async (response) => {
        const body = (await response.json()) as Member | { user: null };
        return response.ok && !("user" in body) ? body : null;
      })
      .then((member) => {
        if (!controller.signal.aborted) setState({ member, loading: false });
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ member: null, loading: false });
      });
  }, [pathname, version]);

  // Ordinary navigation must not cancel the initial member lookup.
  useEffect(
    () => () => {
      pending.current?.abort();
      lastVersion.current = -1;
    },
    [],
  );

  const value = useMemo(() => state, [state]);
  return <MemberContext value={value}>{children}</MemberContext>;
}

export function useMember(): MemberState {
  return useContext(MemberContext);
}
