import { z } from "zod";
import { LIMITS } from "./limits";

/** What an admin can close a confirmed booking as. */
export const ADMIN_BOOKING_OUTCOMES = ["completed", "no_show", "cancelled"] as const;
export type AdminBookingOutcome = (typeof ADMIN_BOOKING_OUTCOMES)[number];

/** The admin status action's answer, shown next to the row. */
export type AdminActionResult = {
  ok: boolean;
  message: string;
  /** "conflict": someone else changed the row first (a stale page); "mfa_required": no authenticator code this session. */
  code?: "conflict" | "mfa_required";
};

/** The status change an admin submits for one booking: only a confirmed booking can be closed. */
export const adminBookingStatusInput = z.object({
  bookingId: z.uuid(),
  status: z.enum(ADMIN_BOOKING_OUTCOMES),
  /** Only used for a cancellation. */
  reason: z.string().trim().max(LIMITS.CANCEL_REASON).optional(),
});

/** "Mark handled" on one contact message. */
export const adminMessageHandledInput = z.object({ messageId: z.uuid() });
