import type { PastVisit, ProfileCopy, UpcomingBooking } from "@/frontend/content/profile";
import type { MemberBookingRow } from "@ayurshuddhi/shared/memberBookings";
import { SERVICES } from "@ayurshuddhi/shared/services";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "15 Oct 2026" from "2026-10-15". Written out (not Intl) so "Sep" never becomes "Sept". */
export function formatBookingDay(isoDate: string): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  const name = MONTHS[(month ?? 0) - 1];
  return name && day && year ? `${day} ${name} ${year}` : isoDate;
}

function serviceTitle(slug: string, copy: ProfileCopy): string {
  return (
    SERVICES.find((service) => service.slug === slug)?.name ?? copy.bookingLabels.fallbackTitle
  );
}

/** Open requests read "Pending" until the clinic confirms them. */
export function toUpcomingBookings(
  rows: readonly MemberBookingRow[],
  copy: ProfileCopy,
): UpcomingBooking[] {
  return rows.map((row) => ({
    id: row.id,
    title: serviceTitle(row.serviceSlug, copy),
    date: formatBookingDay(row.preferredDate),
    time: copy.bookingLabels.timeWindows[row.timeWindow],
    location: copy.bookingLabels.consultationTypes[row.consultationType],
    status: row.status === "confirmed" ? "confirmed" : "pending",
  }));
}

export function toPastVisits(rows: readonly MemberBookingRow[], copy: ProfileCopy): PastVisit[] {
  return rows.map((row) => ({
    id: row.id,
    title: serviceTitle(row.serviceSlug, copy),
    date: formatBookingDay(row.preferredDate),
    details: {
      reference: row.reference,
      timeOfDay: copy.bookingLabels.timeWindows[row.timeWindow],
      consultation: copy.bookingLabels.consultationTypes[row.consultationType],
      notes: row.notes?.trim() ? row.notes : null,
    },
  }));
}
