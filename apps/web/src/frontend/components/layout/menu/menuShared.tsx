import Link from "next/link";
import { SERVICES } from "@ayurshuddhi/shared/services";
import { menu } from "@/frontend/content/nav";
import { ArrowRightIcon } from "@/frontend/components/ui/icons";
import { cn } from "@/frontend/lib/cn";
import type { Member } from "@/frontend/components/layout/MemberProvider";

export type MenuPanelProps = {
  pathname: string;
  member: Member | null;
  signOutAction: () => Promise<void>;
};

/** The treatments shown in the menu: the first `count` services, each linking to its page. */
export function treatmentLinks(count: number) {
  return SERVICES.slice(0, count).map((service) => ({
    label: service.name,
    href: `/${service.slug}`,
  }));
}

export const seeAllLabel = menu.seeAll(SERVICES.length);

/** Small uppercase peach label above a menu group. */
export function MenuLabel({ children, className }: { children: string; className?: string }) {
  return (
    <p className={cn("text-eyebrow font-semibold uppercase tracking-label text-accent", className)}>
      {children}
    </p>
  );
}

/** Peach underlined "See all N treatments" link. */
export function SeeAllLink({ className }: { className?: string }) {
  return (
    <Link
      href={menu.seeAllHref}
      className={cn(
        "inline-flex min-h-11 items-center gap-2 text-body font-semibold text-accent underline underline-offset-4",
        className,
      )}
    >
      {seeAllLabel}
      <ArrowRightIcon aria-hidden="true" width={16} height={16} />
    </Link>
  );
}

/** The one filled button in the menu. */
export function BookButton({ className }: { className?: string }) {
  return (
    <Link
      href={menu.book.href}
      className={cn(
        "flex items-center justify-center gap-2.5 rounded-card bg-accent text-body-l font-semibold text-green-dark transition-colors duration-150 hover:bg-accent-soft",
        className,
      )}
    >
      {menu.book.cta}
      <ArrowRightIcon />
    </Link>
  );
}

/** Log in + Create account, or My profile + Log out when someone is signed in. */
export function AccountActions({
  member,
  signOutAction,
  className,
}: Pick<MenuPanelProps, "member" | "signOutAction"> & { className?: string }) {
  const outlined =
    "flex h-12 min-w-32 flex-1 items-center justify-center rounded-card border border-cream/50 px-3 text-body font-semibold text-cream transition-colors duration-150 hover:border-cream";
  const plain =
    "flex h-12 min-w-32 flex-1 items-center justify-center px-3 text-body text-cream underline underline-offset-4 transition-colors duration-150 hover:text-accent";
  return (
    <div className={cn("flex flex-wrap gap-3", className)}>
      {member ? (
        <>
          <Link href={menu.book.profile.href} className={outlined}>
            {menu.book.profile.label}
          </Link>
          <form action={signOutAction} className="flex min-w-32 flex-1">
            <button type="submit" className={plain}>
              {menu.book.logOut}
            </button>
          </form>
        </>
      ) : (
        <>
          <Link href={menu.book.login.href} className={outlined}>
            {menu.book.login.label}
          </Link>
          <Link href={menu.book.signup.href} className={plain}>
            {menu.book.signup.label}
          </Link>
        </>
      )}
    </div>
  );
}
