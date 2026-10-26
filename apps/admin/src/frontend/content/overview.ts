import { common } from "@/frontend/content/common";
import { compareVisitorPill, compareWithLastWeek, plural } from "@/frontend/lib/format";

/**
 * Every number on the Overview comes with a one-line sentence, and a small ⓘ button that explains
 * it. Comparisons are in words ("4 more than last week") and only appear when either week has data.
 */
export const overview = {
  loading: "Loading…",
  unavailable: "These numbers can't be loaded right now. Please try again in a minute.",
  title: "Overview",
  greeting: { morning: "Good morning", afternoon: "Good afternoon", evening: "Good evening" },
  tiles: {
    label: "Key numbers",
    helpButton: (label: string) => `What does “${label}” mean?`,
    visitsToday: {
      title: "Visits today",
      sentence: (count: number, next: { time: string; name: string | null } | null) => {
        if (count === 0) return "No visits today.";
        const head = `${plural(count, "visit")} today.`;
        return next
          ? `${head} Next at ${next.time} with ${next.name ?? common.unnamedPatient}.`
          : `${head} All of them are over for now.`;
      },
      help: "Booked visits with a start time today. Cancelled bookings and online bookings still waiting for payment are left out. It includes visits that already happened this morning.",
    },
    upcoming: {
      title: "Next 7 days",
      sentence: (count: number, next: { when: string; name: string | null } | null) =>
        count === 0 || !next
          ? "Nothing booked for the next 7 days."
          : `${plural(count, "visit")} booked. First: ${next.when} with ${next.name ?? common.unnamedPatient}.`,
      help: "Booked visits that start between now and 7 days from now. Cancelled bookings and online bookings still waiting for payment are left out.",
    },
    newBookings: {
      title: "New bookings (last 7 days)",
      sentence: (thisWeek: number) =>
        thisWeek === 0
          ? "No new bookings in the last 7 days."
          : `${plural(thisWeek, "booking")} made in the last 7 days.`,
      /** null when both weeks are empty: there is nothing to compare. */
      pill: (thisWeek: number, lastWeek: number) =>
        thisWeek === 0 && lastWeek === 0 ? null : compareWithLastWeek(thisWeek, lastWeek),
      help: "A booking is counted on the day it was made on the website, whenever the visit itself is. Online bookings still waiting for payment are left out. The last 7 days include today; “last week” is the 7 days before that.",
    },
    visitors: {
      title: "Website visitors (last 7 days)",
      sentence: (count: number) =>
        count === 0
          ? "No visitors in the last 7 days."
          : `${plural(count, "person", "people")} visited the website.`,
      pill: (now: number, before: number | null) => compareVisitorPill(now, before, before ?? 0, 7),
      help: "How many different people opened the website in the last 7 days, counted by Vercel. The pill compares with the 7 days before that, once those had at least 10 visitors.",
    },
    cash: {
      title: "Cash expected (next 7 days)",
      sentence: (paise: number, visits: number) =>
        visits === 0
          ? "Nothing to collect in the next 7 days."
          : `${plural(visits, "visit")}, paid at the clinic.`,
      help: "Adds up the price of every booked visit in the next 7 days that will be paid at the clinic. Cancelled visits and online payments are not included.",
    },
  },
  chart: {
    title: "Bookings received per day",
    intro: (days: number) => `Bookings made on each of the last ${days} days.`,
    today: "Today",
    busiestTag: "Busiest",
    summary: (busiest: { date: string; total: number }) =>
      `Busiest day: ${busiest.date} with ${plural(busiest.total, "booking")}`,
    empty: (days: number) => `No bookings in the last ${days} days.`,
    tableCaption: (days: number) => `Bookings received per day for the last ${days} days`,
    dayColumn: "Day",
    countColumn: "Bookings",
  },
  attention: {
    title: "Needs attention",
    visits: {
      title: "Today's visits",
      empty: "No visits today. New bookings for today will show up here.",
      seeAll: (total: number) => `${common.seeAll} ${total} visits today`,
    },
    messages: {
      title: "Recent messages",
      empty: "No new messages in the last 3 days. New messages will show up here.",
      seeAll: (total: number) => `${common.seeAll} ${total} new messages`,
    },
  },
};
