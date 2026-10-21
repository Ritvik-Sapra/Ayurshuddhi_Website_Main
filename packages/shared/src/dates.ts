import { CLINIC_TIME_ZONE } from "./constants";

/** Today's calendar date in the clinic's time zone, as YYYY-MM-DD. */
export function clinicToday(now: Date = new Date()): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", { timeZone: CLINIC_TIME_ZONE }).format(now);
}

/** Adds whole days to a YYYY-MM-DD date (calendar arithmetic, no time zone involved). */
export function addDays(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** True for a real calendar date written as YYYY-MM-DD (rejects 2026-02-30). */
export function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Calendar date and wall-clock time of an instant in the clinic's time zone, as numbers. */
function clinicParts(instant: string | Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: CLINIC_TIME_ZONE,
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    hourCycle: "h23",
  }).formatToParts(new Date(instant));
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((entry) => entry.type === type)?.value);
  return {
    year: part("year"),
    month: part("month"),
    day: part("day"),
    hour: part("hour"),
    minute: part("minute"),
  };
}

/** The YYYY-MM-DD calendar date of an instant in clinic time. */
export function clinicDateOf(instant: string | Date): string {
  const { year, month, day } = clinicParts(instant);
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/**
 * "15 Oct 2026" from "2026-10-15" (a calendar date) or from an instant, read in clinic time.
 * Written out (not Intl) so "Sep" never becomes "Sept" and server and browser always agree.
 */
export function formatClinicDay(value: string): string {
  const [year, month, day] = (isIsoDate(value) ? value : clinicDateOf(value))
    .split("-")
    .map(Number);
  const name = MONTHS[(month ?? 0) - 1];
  return name && day && year ? `${day} ${name} ${year}` : value;
}

/** "10:30 AM" from an instant, in clinic time (IST). Written out for the same reason. */
export function formatClinicTime(instant: string): string {
  const { hour, minute } = clinicParts(instant);
  if (Number.isNaN(hour) || Number.isNaN(minute)) return "";
  const suffix = hour < 12 ? "AM" : "PM";
  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${suffix}`;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** "Tue" for a calendar date (YYYY-MM-DD) or an instant read in clinic time. */
export function formatClinicWeekday(value: string): string {
  const date = isIsoDate(value) ? value : clinicDateOf(value);
  return WEEKDAYS[new Date(`${date}T00:00:00Z`).getUTCDay()] ?? "";
}

/** "Mon 26 Oct" for a day chip. */
export function formatClinicDayChip(isoDate: string): string {
  return `${formatClinicWeekday(isoDate)} ${formatClinicDay(isoDate).replace(/ \d{4}$/, "")}`;
}

/** "10:00 – 10:45 AM", or "11:30 AM – 12:15 PM" when the slot crosses noon. Clinic time. */
export function formatClinicRange(startsAt: string, endsAt: string): string {
  const start = formatClinicTime(startsAt);
  const end = formatClinicTime(endsAt);
  const [startClock, startSuffix] = start.split(" ");
  return startSuffix === end.split(" ")[1] ? `${startClock} – ${end}` : `${start} – ${end}`;
}
