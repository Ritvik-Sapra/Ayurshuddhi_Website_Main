/** Booking statuses, as the booking_status enum in the database. */
export const BOOKING_STATUSES = [
  "pending_payment",
  "confirmed",
  "cancelled",
  "completed",
  "no_show",
] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

/** Bookings still ahead of the member, shown under "Upcoming consultations" until they start. */
export const UPCOMING_STATUSES = [
  "pending_payment",
  "confirmed",
] as const satisfies readonly BookingStatus[];

/** Bookings shown under "Past visits": closed by the clinic, or confirmed and already started. */
export const PAST_STATUSES = [
  "confirmed",
  "completed",
  "no_show",
] as const satisfies readonly BookingStatus[];

/**
 * One of the signed-in member's own bookings, with only what the profile page shows: never the
 * contact details snapshotted from the form or anything the clinic records about the visit.
 */
export type MemberBookingRow = {
  id: string;
  reference: string;
  serviceName: string;
  /** ISO timestamps. */
  startsAt: string;
  endsAt: string;
  status: BookingStatus;
  /** What the member wrote when booking (up to 500 characters). */
  notes: string | null;
};
