import { CLINIC_TIME_ZONE } from "@ayurshuddhi/shared/constants";
import {
  clinicDateOf,
  formatClinicDay,
  formatClinicTime,
  formatClinicWeekday,
} from "@ayurshuddhi/shared/dates";

/** Every date and time the panel shows is in the clinic's time zone (Asia/Kolkata), 12-hour. */

/** "Mon, 27 Oct", with the year added only when it is not the current one. */
export function formatDate(value: string, now: Date = new Date()): string {
  const day = formatClinicDay(value);
  const year = day.slice(-4);
  const short = day.slice(0, -5);
  const sameYear = year === clinicDateOf(now).slice(0, 4);
  return `${formatClinicWeekday(value)}, ${short}${sameYear ? "" : ` ${year}`}`;
}

export { formatClinicTime as formatTime };

/** "Mon, 27 Oct, 11:30 AM". */
export function formatDateTime(value: string, now: Date = new Date()): string {
  return `${formatDate(value, now)}, ${formatClinicTime(value)}`;
}

/** "Thursday, 22 October" for the greeting. */
export function formatToday(now: Date): string {
  const parts = new Intl.DateTimeFormat("en-IN", {
    timeZone: CLINIC_TIME_ZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
  }).formatToParts(now);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value;
  return `${part("weekday")}, ${part("day")} ${part("month")}`;
}

/** Which part of the day it is at the clinic right now. */
export function dayPart(now: Date): "morning" | "afternoon" | "evening" {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: CLINIC_TIME_ZONE,
      hour: "numeric",
      hourCycle: "h23",
    }).format(now),
  );
  return hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening";
}

const relative = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

const calendarDaysBetween = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

/** "in 2 hours", "35 minutes ago", "yesterday", "in 3 days": plain words, clinic calendar days. */
export function relativeTime(value: string, now: Date = new Date()): string {
  const minutes = Math.round((Date.parse(value) - now.getTime()) / 60_000);
  if (Math.abs(minutes) < 1) return "just now";
  if (Math.abs(minutes) < 60) return relative.format(minutes, "minute");
  const days = calendarDaysBetween(clinicDateOf(now), clinicDateOf(value));
  if (days === 0) return relative.format(Math.round(minutes / 60), "hour");
  if (Math.abs(days) < 14) return relative.format(days, "day");
  if (Math.abs(days) < 60) return relative.format(Math.round(days / 7), "week");
  return relative.format(Math.round(days / 30), "month");
}

/** "₹1,20,000" (Indian digit grouping); decimals only when the amount has paise. */
export function formatMoney(paise: number): string {
  const hasPaise = paise % 100 !== 0;
  return `₹${new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: hasPaise ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(paise / 100)}`;
}

/** "1 visit", "3 visits". */
export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}

/** "4 more than last week", "2 fewer than last week" or "same as last week". */
export function compareWithLastWeek(thisWeek: number, lastWeek: number): string {
  const gap = thisWeek - lastWeek;
  if (gap === 0) return "same as last week";
  return `${Math.abs(gap)} ${gap > 0 ? "more" : "fewer"} than last week`;
}

/** "panchakarma-detox" → "Panchakarma detox", for a service slug that matches no service. */
export function humanizeSlug(slug: string): string {
  const text = slug.replace(/-/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Below this many visitors in the period before, a comparison would only mislead. */
export const MIN_VISITORS_TO_COMPARE = 10;

/**
 * The pill under a website number: the comparison in words once the period before had enough
 * visitors (`beforeVisitors`) to compare with, otherwise "New this week" / "New this month".
 * null: nothing to say (Vercel could not answer for the earlier period, or both are empty).
 */
export function compareVisitorPill(
  current: number,
  before: number | null,
  beforeVisitors: number,
  days: number,
): string | null {
  if (before === null || (current === 0 && before === 0)) return null;
  if (beforeVisitors >= MIN_VISITORS_TO_COMPARE) return compareWithEarlier(current, before);
  return current === 0 ? null : days >= 30 ? "New this month" : "New this week";
}

/** "4 more than the period before", "2 fewer than the period before" or "same as the period before". */
export function compareWithEarlier(current: number, before: number): string {
  const gap = current - before;
  if (gap === 0) return "same as the period before";
  return `${Math.abs(gap)} ${gap > 0 ? "more" : "fewer"} than the period before`;
}
