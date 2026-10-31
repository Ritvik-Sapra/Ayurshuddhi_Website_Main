export type NavLink = { label: string; href: string };

/** Full-screen menu overlay links (Figma: Nav/Menu Overlay). */
/** Pages that are not live yet point here. Switch a link back to its real route when it ships. */
export const MAINTENANCE = "/maintenance";

/** A menu link; `badge` is a small pill after the label (the page is not live yet). */
export type MenuLink = NavLink & { badge?: string };

/**
 * The full-screen menu. Treatments come from the shared services list (see MenuPanel.tsx), so the
 * list and the "See all N" count never go stale. Phone, email, hours and address come from site.ts.
 */
export const menu = {
  exploreLabel: "Explore",
  explore: [
    { label: "Home", href: "/" },
    { label: "About us", href: "/about" },
    { label: "Services", href: "/services" },
    { label: "Blogs", href: MAINTENANCE, badge: "Coming soon" },
    { label: "Contact", href: "/contact" },
  ] satisfies MenuLink[],
  treatmentsLabel: "Treatments",
  seeAll: (count: number) => `See all ${count} treatments`,
  seeAllHref: "/services",
  book: {
    label: "Book a visit",
    line: "Consultations at our Greater Noida clinic, or online.",
    cta: "Book a consultation",
    href: "/book",
    accountLabel: "Your account",
    login: { label: "Log in", href: "/login" },
    signup: { label: "Create account", href: "/signup" },
    profile: { label: "My profile", href: "/profile" },
    logOut: "Log out",
  },
  /** The two quick actions at the bottom of the phone menu. */
  quick: { call: "Call us", email: "Email us" },
};
