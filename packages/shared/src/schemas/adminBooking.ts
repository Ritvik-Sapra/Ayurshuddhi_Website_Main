/** What an admin can close a confirmed booking as. */
export const ADMIN_BOOKING_OUTCOMES = ["completed", "no_show", "cancelled"] as const;
export type AdminBookingOutcome = (typeof ADMIN_BOOKING_OUTCOMES)[number];

/** The admin status action's answer, shown next to the row. */
export type AdminActionResult = { ok: boolean; message: string };
