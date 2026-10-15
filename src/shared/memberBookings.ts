import type { ConsultationType, TimeWindow } from "@/shared/schemas/bookingRequest";

/** Statuses a booking request moves through (set by the clinic). */
export type BookingRequestStatus = "new" | "contacted" | "confirmed" | "cancelled" | "completed";

/** Requests still ahead of the member: shown under "Upcoming consultations" while the date is today or later. */
export const UPCOMING_STATUSES = [
  "new",
  "contacted",
  "confirmed",
] as const satisfies readonly BookingRequestStatus[];

/**
 * One of the signed-in member's own booking requests, with only what the profile page shows.
 * Never the clinic's internal notes or the contact details typed into the request.
 */
export type MemberBookingRow = {
  id: string;
  reference: string;
  serviceSlug: string;
  /** YYYY-MM-DD, the day the member asked for (clinic time). */
  preferredDate: string;
  timeWindow: TimeWindow;
  consultationType: ConsultationType;
  status: BookingRequestStatus;
  /** What the member wrote in the request (up to 500 characters). */
  notes: string | null;
};
