"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { navIcons } from "@/frontend/components/ui/icons";
import { nav } from "@/frontend/content/nav";
import { isActivePath } from "@/frontend/lib/links";

/** Phones (below 640px): the sections as a fixed bar at the bottom, icon above a text label. */
export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label={nav.label}
      className="bottom-nav fixed inset-x-0 bottom-0 z-40 border-t border-border bg-canvas sm:hidden print:hidden"
    >
      <ul className="grid grid-cols-4">
        {nav.tabs.map((tab) => {
          const active = isActivePath(pathname, tab.href);
          const Icon = navIcons[tab.icon];
          return (
            <li key={tab.href}>
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={`flex h-13.75 flex-col items-center justify-center gap-1 border-t-2 text-xs ${
                  active ? "border-ink font-semibold text-ink" : "border-transparent text-ink-muted"
                }`}
              >
                <Icon />
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
