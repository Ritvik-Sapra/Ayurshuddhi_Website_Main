import { overview } from "@/frontend/content/overview";
import { compareVisitorPill, plural } from "@/frontend/lib/format";
import { SERVICES } from "@ayurshuddhi/shared/services";

/** Check the Supabase free plan limit (database size) before trusting this number. */
export const FREE_DB_LIMIT_MB = 500;
/** Check the Vercel Hobby plan limit (web analytics events per month) before trusting this number. */
export const HOBBY_EVENT_LIMIT = 2500;
/** A usage bar turns into a warning at this share of its limit. */
export const WARN_PERCENT = 80;

const number = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 1 });
export const formatNumber = (value: number) => number.format(value);

/** Friendly names for the website's pages, by path. Anything not listed shows its raw path. */
const PAGE_NAMES: Record<string, string> = {
  "/": "Home",
  "/book": "Booking page",
  "/services": "Services",
  "/blogs": "Blog",
  "/about": "About us",
  "/contact": "Contact",
  "/profile": "My profile",
  "/privacy-policy": "Privacy policy",
  "/terms": "Terms and conditions",
  // One page per service: /ayurveda → "Ayurveda".
  ...Object.fromEntries(SERVICES.map((service) => [`/${service.slug}`, service.name])),
};

/** Sign-in and system pages: not something staff need told apart, so they share one row. */
const OTHER_PAGES = "Other (sign-in and system pages)";
const SYSTEM_PATHS = new Set([
  "/login",
  "/signup",
  "/forgot-password",
  "/reset-password",
  "/maintenance",
]);

export function pageName(path: string | null): string {
  if (!path) return "Other pages";
  const clean = path.length > 1 ? path.replace(/\/$/, "") : path;
  if (SYSTEM_PATHS.has(clean) || clean.startsWith("/auth/")) return OTHER_PAGES;
  return PAGE_NAMES[clean] ?? clean;
}

/** "IN" → "India". */
export function countryName(code: string | null): string {
  if (!code) return "Unknown";
  try {
    return new Intl.DisplayNames("en", { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}

/** "mobile" → "Phone". */
export const deviceName = (type: string | null) =>
  ({ mobile: "Phone", desktop: "Computer", tablet: "Tablet" })[type ?? ""] ?? type ?? "Unknown";

const DIRECT = "Typed the address or a bookmark";
/** "l.facebook.com" → "Facebook", "google.co.in" → "Google search", no referrer → typed or bookmarked. */
export function referrerName(host: string | null): string {
  const name = (host ?? "").toLowerCase();
  if (!name || name === "(none)") return DIRECT;
  if (/(^|\.)google\./.test(name)) return "Google search";
  if (/(^|\.)bing\./.test(name)) return "Bing search";
  if (/(^|\.)instagram\./.test(name)) return "Instagram";
  if (/(^|\.)facebook\./.test(name) || name === "fb.com") return "Facebook";
  if (/(^|\.)whatsapp\./.test(name) || name === "wa.me") return "WhatsApp";
  return name;
}

export const analytics = {
  title: "Analytics",
  intro: "How many people visit the website, and how many of them book.",
  periodLabel: "Show numbers for",
  periods: { "7": "Last 7 days", "30": "Last 30 days" },
  /** For the sections that read our own database; Vercel failures use vercelErrors. */
  unavailable: "These numbers can't be loaded right now. Please try again in a few minutes.",
  visitors: {
    section: "People visiting the website",
    visitors: {
      title: "Visitors",
      sentence: (count: number) =>
        count === 0
          ? "No visitors in this period."
          : `${plural(count, "person", "people")} visited the website.`,
      help: "Each person is counted once in the period, even if they came back several times. Counted by Vercel, so people who block tracking are missing.",
    },
    pageViews: {
      title: "Page views",
      sentence: (count: number) =>
        count === 0
          ? "No pages were opened in this period."
          : `${plural(count, "page")} opened in total.`,
      help: "Every time someone opens a page of the website counts once, so one visitor can add many page views.",
    },
    compare: compareVisitorPill,
    testingNote: "Visits from our own testing may be included until the site has regular traffic.",
    chart: {
      title: "Visitors per day",
      intro: (days: number) => `Visitors on each of the last ${days} days.`,
      today: "Today",
      busiestTag: "Busiest",
      summary: (busiest: { date: string; total: number }) =>
        `Busiest day: ${busiest.date} with ${plural(busiest.total, "visitor")}`,
      empty: (days: number) => `No visitors in the last ${days} days.`,
      tableCaption: (days: number) => `Visitors per day for the last ${days} days`,
      dayColumn: "Day",
      countColumn: "Visitors",
    },
    dayEdges:
      "Website visitor days are counted in UTC, so a day's edges can be off by a few hours.",
    pages: { title: "Most visited pages", empty: "No pages were opened in this period." },
    referrers: { title: "Where visitors came from", empty: "No visits in this period." },
    countries: { title: "Countries", empty: "No visitors in this period." },
    browsers: { title: "Browsers", empty: "No visitors in this period." },
    systems: { title: "Operating systems", empty: "No visitors in this period." },
    share: (visitors: number, total: number) =>
      `${plural(visitors, "visitor")} (${total === 0 ? 0 : Math.round((visitors / total) * 100)}%)`,
    visitorCount: (count: number) => plural(count, "visitor"),
    devices: {
      title: "Phone or computer",
      sentence: (tenths: number) => `${tenths} out of 10 visitors use a phone.`,
      barLabel: "Share of visitors using a phone",
      empty: "No visitors in this period.",
    },
  },
  funnel: {
    section: "From visit to booking",
    /** Below this many booking-page visitors a rate would swing wildly, so it is not shown. */
    minVisitors: 30,
    sentence: (per100: string) =>
      `Out of 100 people who opened the booking page, ${per100} booked a visit.`,
    tooFew: (visitors: number, bookings: number) =>
      `Not enough visits yet to show a rate. ${plural(visitors, "person", "people")} opened the booking page and ${bookings} booked a visit.`,
    detail: (visitors: number, bookings: number) =>
      `${plural(visitors, "person", "people")} opened the booking page, and ${plural(bookings, "booking")} ${bookings === 1 ? "was" : "were"} made.`,
    footnote:
      "Approximate: visitors are counted by Vercel, bookings by our database. A booking counts on the day it was made, and unpaid online bookings are left out.",
  },
  accounts: {
    section: "Accounts and database",
    accounts: {
      title: "People with an account",
      sentence: (recent: number, days: number) =>
        recent === 0
          ? `No new accounts in the last ${days} days.`
          : `${plural(recent, "new account")} in the last ${days} days.`,
      help: "Counted once they confirm their email.",
    },
    database: {
      title: "Database size",
      value: (mb: number) => `${formatNumber(mb)} MB`,
      sentence: (mb: number, percent: number) =>
        `Using ${formatNumber(mb)} MB of ${FREE_DB_LIMIT_MB} MB (${percent}%)`,
      barLabel: "Share of the database space used",
      help: "How much space everything the website stores takes up (bookings, messages, accounts). The free plan has a fixed limit.",
      warning:
        "The database is almost full. Ask your developer to free up space or upgrade the plan before it stops saving new bookings.",
    },
  },
  allowance: {
    section: "Analytics allowance",
    title: "Page views this month",
    sentence: (used: number) =>
      `${formatNumber(used)} of ${formatNumber(HOBBY_EVENT_LIMIT)} used this month`,
    barLabel: "Share of this month's page-view allowance used",
    help: "The free Vercel plan only counts a fixed number of page views each month. The month starts on the 1st.",
    warning:
      "Almost at the limit. After it, Vercel stops counting visitors until next month, so the website numbers above would look lower than they really are.",
  },
  footer:
    "Website numbers are read from Vercel each time you open this page, and Vercel can take a few minutes to count a new visit. Booking numbers are live.",
  openVercel: "Open in Vercel",
  helpButton: overview.tiles.helpButton,
};
