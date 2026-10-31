"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { menu } from "@/frontend/content/nav";
import { site } from "@/frontend/content/site";
import { ChevronDownIcon, MailIcon, PhoneIcon } from "@/frontend/components/ui/icons";
import { cn } from "@/frontend/lib/cn";
import {
  AccountActions,
  BookButton,
  MenuLabel,
  SeeAllLink,
  treatmentLinks,
  type MenuPanelProps,
} from "@/frontend/components/layout/menu/menuShared";

const TREATMENT_COUNT = 3;
const row =
  "flex min-h-13 w-full items-center border-b border-cream/12 font-heading text-h5 transition-colors duration-150 short:min-h-11 short:text-h6";

/** Below md: one list (Services opens in place), with booking and contact pinned underneath. */
export function MenuMobile({ pathname, member, signOutAction }: MenuPanelProps) {
  const [servicesOpen, setServicesOpen] = useState(false);
  const panelId = useId();
  const quick =
    "flex h-11 flex-1 items-center justify-center gap-2 rounded-card border border-cream/30 text-body text-cream";
  return (
    <div className="absolute inset-x-3 bottom-3 top-20 flex flex-col short:flex-row">
      <nav
        aria-label="Menu"
        data-lenis-prevent
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pt-4 short:pt-0"
      >
        <MenuLabel className="rm-link mb-1.5">{menu.exploreLabel}</MenuLabel>
        <ul>
          {menu.explore.map((link) => {
            const current = pathname === link.href && !link.badge;
            if (link.href === menu.seeAllHref) {
              return (
                <li key={link.label} className="rm-link">
                  <button
                    type="button"
                    aria-expanded={servicesOpen}
                    aria-controls={panelId}
                    onClick={() => setServicesOpen((open) => !open)}
                    className={cn(
                      row,
                      "justify-between pl-5 text-left font-normal text-cream/80",
                      servicesOpen && "border-b-0",
                    )}
                  >
                    {link.label}
                    <ChevronDownIcon
                      className={cn(
                        "mr-1 transition-transform duration-150",
                        servicesOpen && "rotate-180",
                      )}
                    />
                  </button>
                  {servicesOpen ? (
                    <div id={panelId} className="flex flex-col border-b border-cream/12 pb-2 pl-5">
                      {treatmentLinks(TREATMENT_COUNT).map((treatment) => (
                        <Link
                          key={treatment.href}
                          href={treatment.href}
                          aria-current={pathname === treatment.href ? "page" : undefined}
                          className="flex min-h-11 items-center text-body-l text-cream aria-[current=page]:font-semibold"
                        >
                          {treatment.label}
                        </Link>
                      ))}
                      <SeeAllLink />
                    </div>
                  ) : null}
                </li>
              );
            }
            return (
              <li key={link.label} className="rm-link">
                <Link
                  href={link.href}
                  aria-current={current ? "page" : undefined}
                  className={cn(
                    row,
                    "gap-3",
                    current ? "font-medium text-cream" : "pl-5 font-normal text-cream/80",
                  )}
                >
                  {current ? (
                    <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-accent" />
                  ) : null}
                  {link.label}
                  {link.badge ? (
                    <span className="rounded-full border border-cream/40 px-2 py-0.5 font-sans text-eyebrow font-semibold tracking-wide text-cream">
                      {link.badge}
                    </span>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="rm-chrome flex shrink-0 flex-col gap-3 border-t border-cream/14 px-6 pb-4 pt-4 short:w-80 short:justify-center short:overflow-y-auto short:border-l short:border-t-0 short:py-2">
        <BookButton className="h-13" />
        <AccountActions member={member} signOutAction={signOutAction} />
        <div className="flex gap-3">
          <a href={site.phoneHref} className={quick}>
            <PhoneIcon />
            {menu.quick.call}
          </a>
          <a href={`mailto:${site.email}`} className={quick}>
            <MailIcon />
            {menu.quick.email}
          </a>
        </div>
      </div>
    </div>
  );
}
