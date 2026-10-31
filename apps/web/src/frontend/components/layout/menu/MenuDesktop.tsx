import Link from "next/link";
import { menu } from "@/frontend/content/nav";
import { site } from "@/frontend/content/site";
import { ClockIcon, MailIcon, PhoneIcon } from "@/frontend/components/ui/icons";
import { cn } from "@/frontend/lib/cn";
import {
  AccountActions,
  BookButton,
  MenuLabel,
  SeeAllLink,
  treatmentLinks,
  type MenuPanelProps,
} from "@/frontend/components/layout/menu/menuShared";

const TREATMENT_COUNT = 5;

/** md and up: Explore | Treatments | Book a visit, with the contact bar underneath. */
export function MenuDesktop({ pathname, member, signOutAction }: MenuPanelProps) {
  const bar = "flex min-h-11 items-center gap-2.5 transition-colors hover:text-accent";
  return (
    <div
      data-lenis-prevent
      className="absolute inset-x-3 bottom-3 top-(--nav-height) flex flex-col lg:inset-x-5 lg:bottom-5"
    >
      <nav aria-label="Menu" className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.3fr)] items-start px-6 pb-8 pt-4 lg:grid-cols-3 lg:px-16 xl:px-28">
          <div className="flex flex-col gap-5 pr-6 lg:pr-12">
            <MenuLabel className="rm-link">{menu.exploreLabel}</MenuLabel>
            <ul className="flex flex-col gap-1">
              {menu.explore.map((link) => {
                const current = pathname === link.href && !link.badge;
                return (
                  <li key={link.label} className="rm-link">
                    <Link
                      href={link.href}
                      aria-current={current ? "page" : undefined}
                      className={cn(
                        "flex min-h-14 items-center gap-3.5 font-heading text-h5 transition-colors duration-150 lg:min-h-16 lg:text-h3",
                        current
                          ? "font-medium text-cream"
                          : "pl-5.5 font-normal text-cream/80 hover:text-cream",
                      )}
                    >
                      {current ? (
                        <span
                          aria-hidden="true"
                          className="size-2 shrink-0 rounded-full bg-accent"
                        />
                      ) : null}
                      {link.label}
                      {link.badge ? (
                        <span className="rounded-full border border-cream/40 px-2.5 py-1 font-sans text-eyebrow font-semibold tracking-wide text-cream">
                          {link.badge}
                        </span>
                      ) : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="rm-link flex flex-col gap-5 border-l border-cream/14 px-4 lg:px-12">
            <MenuLabel>{menu.treatmentsLabel}</MenuLabel>
            <ul className="flex flex-col gap-0.5">
              {treatmentLinks(TREATMENT_COUNT).map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    aria-current={pathname === link.href ? "page" : undefined}
                    className="flex min-h-12 items-center text-card text-cream transition-colors hover:text-accent aria-[current=page]:font-semibold"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
            <SeeAllLink />
          </div>

          <div className="border-l border-cream/14 pl-4 lg:pl-12">
            <div className="rm-link flex flex-col gap-5 rounded-md border border-cream/14 bg-cream/6 p-5 lg:p-8">
              <MenuLabel>{menu.book.label}</MenuLabel>
              <p className="font-heading text-h6 font-normal">{menu.book.line}</p>
              <BookButton className="h-14 text-body lg:text-body-l" />
              <div className="h-px bg-cream/14" />
              <p className="text-small text-cream/80">{menu.book.accountLabel}</p>
              <AccountActions member={member} signOutAction={signOutAction} />
            </div>
          </div>
        </div>
      </nav>

      <div className="rm-chrome flex shrink-0 flex-wrap items-center justify-between gap-x-9 gap-y-1 border-t border-cream/14 px-6 py-3 text-body text-cream/85 lg:px-11">
        <div className="flex flex-wrap items-center gap-x-9 gap-y-1">
          <a href={site.phoneHref} className={bar}>
            <PhoneIcon />
            {site.phone}
          </a>
          <a href={`mailto:${site.email}`} className={bar}>
            <MailIcon />
            {site.email}
          </a>
          <span className="flex min-h-11 items-center gap-2.5">
            <ClockIcon />
            {site.hours.map((row) => `${row.label} ${row.value}`).join(" · ")}
          </span>
        </div>
        <span>{site.address.line}</span>
      </div>
    </div>
  );
}
