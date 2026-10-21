import type { PastVisit, ProfileCopy, UpcomingBooking } from "@/frontend/content/profile";
import { formatClinicDay, formatClinicTime } from "@ayurshuddhi/shared/dates";
import type { MemberBookingRow } from "@ayurshuddhi/shared/memberBookings";

/** Confirmed bookings read "Confirmed"; one still waiting for payment reads "Pending". */
export function toUpcomingBookings(
  rows: readonly MemberBookingRow[],
  copy: ProfileCopy,
): UpcomingBooking[] {
  return rows.map((row) => ({
    id: row.id,
    title: row.serviceName,
    date: formatClinicDay(row.startsAt),
    time: formatClinicTime(row.startsAt),
    location: copy.bookingLocation,
    status: row.status === "confirmed" ? "confirmed" : "pending",
  }));
}

export function toPastVisits(rows: readonly MemberBookingRow[], copy: ProfileCopy): PastVisit[] {
  return rows.map((row) => ({
    id: row.id,
    title: row.serviceName,
    date: formatClinicDay(row.startsAt),
    statusLabel:
      row.status === "completed" || row.status === "no_show"
        ? copy.past.statusLabels[row.status]
        : copy.past.statusLabels.confirmed,
    details: {
      reference: row.reference,
      time: formatClinicTime(row.startsAt),
      notes: row.notes?.trim() ? row.notes : null,
    },
  }));
}
