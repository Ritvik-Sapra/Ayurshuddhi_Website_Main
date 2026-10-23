import { awaitingUpdate, statusLabels } from "@/frontend/content/labels";
import type { BookingStatus } from "@ayurshuddhi/shared/memberBookings";

/**
 * The label to show for a booking. A confirmed visit whose end time has passed shows "Awaiting
 * update" instead, because nobody has marked it Done or Didn't come.
 */
export function bookingStatusEntry(status: BookingStatus, endsAt: string, now: Date) {
  return status === "confirmed" && Date.parse(endsAt) < now.getTime()
    ? awaitingUpdate
    : statusLabels[status];
}
