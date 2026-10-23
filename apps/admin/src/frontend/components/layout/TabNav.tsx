"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { nav } from "@/frontend/content/nav";
import { isActivePath } from "@/frontend/lib/links";

/** Section tabs along the top, from 640px up (phones use the bottom navigation instead). */
export function TabNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label={nav.label}
      className="hidden border-b border-border bg-canvas sm:block print:hidden"
    >
      <ul className="mx-auto flex w-full max-w-page gap-2 px-6">
        {nav.tabs.map((tab) => {
          const active = isActivePath(pathname, tab.href);
          return (
            <li key={tab.href}>
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-11 items-center border-b-2 px-2 ${
                  active
                    ? "border-ink font-semibold text-ink"
                    : "border-transparent text-ink-muted hover:text-ink"
                }`}
              >
                {tab.label}
              </Link>
            </li>
          );
        })}
        {nav.showSoon
          ? nav.soon.map((label) => (
              <li key={label}>
                <span
                  aria-disabled="true"
                  className="flex min-h-11 items-center gap-2 border-b-2 border-transparent px-2 text-ink-muted"
                >
                  {label}
                  <span className="rounded-card border border-border px-2 text-xs">
                    {nav.soonLabel}
                  </span>
                </span>
              </li>
            ))
          : null}
      </ul>
    </nav>
  );
}
