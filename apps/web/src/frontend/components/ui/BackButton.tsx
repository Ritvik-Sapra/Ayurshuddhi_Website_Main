"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { cn } from "@/frontend/lib/cn";
import { hasInAppHistory } from "@/frontend/lib/navHistory";

type BackButtonProps = {
  /** Where to go when there is no earlier page of this site to return to (e.g. after an OAuth redirect). */
  fallbackHref?: string;
  label?: string;
  className?: string;
};

/**
 * "Back" for the account pages. Returns to the previous page of this site; when the visitor
 * arrived from elsewhere (a link, Google sign-in) it goes to `fallbackHref` instead, so it never
 * leaves the site or replays an auth callback.
 */
export function BackButton({ fallbackHref = "/", label = "Back", className }: BackButtonProps) {
  const router = useRouter();
  return (
    <Link
      href={fallbackHref}
      onClick={(event) => {
        const newTab = event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
        if (newTab || !hasInAppHistory()) return;
        event.preventDefault();
        router.back();
      }}
      className={cn(
        "inline-flex min-h-11 items-center gap-2 rounded-sm bg-glass-strong py-2 pl-3 pr-4 text-small text-cream",
        "transition-colors duration-150 ease-out hover:bg-cream/15",
        className,
      )}
    >
      <svg
        viewBox="0 0 16 16"
        width={16}
        height={16}
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <path
          d="M10 3L5 8L10 13"
          className="stroke-current"
          strokeWidth={1.6}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {label}
    </Link>
  );
}
