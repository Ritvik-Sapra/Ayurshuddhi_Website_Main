"use server";
import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/backend/db/client";
import { dbErrorCode } from "@ayurshuddhi/db/errors";
import { auditLogs, bookings } from "@ayurshuddhi/db/schema";
import { getAdmin } from "@/backend/services/admin";
import { LIMITS } from "@ayurshuddhi/shared/schemas/limits";
import {
  ADMIN_BOOKING_OUTCOMES,
  type AdminActionResult,
} from "@ayurshuddhi/shared/schemas/adminBooking";

const DEFAULT_CANCEL_REASON = "Cancelled by the clinic";

const inputSchema = z.object({
  bookingId: z.uuid(),
  status: z.enum(ADMIN_BOOKING_OUTCOMES),
  reason: z.string().trim().max(LIMITS.CANCEL_REASON).optional(),
});

/**
 * Admin: closes a confirmed booking as completed, no-show or cancelled. The admin check runs again
 * here (a Server Action is a public endpoint, whatever page rendered it). Only a booking that is
 * still 'confirmed' changes: the WHERE carries the expected status, so if two admins click at
 * once, one update applies and the other matches nothing. Each change writes an audit_logs row
 * in the same transaction.
 */
export async function updateBookingStatusAction(
  _previous: AdminActionResult | null,
  formData: FormData,
): Promise<AdminActionResult> {
  const admin = await getAdmin();
  if (!admin) return { ok: false, message: "You don't have access to this." };

  const parsed = inputSchema.safeParse({
    bookingId: formData.get("bookingId"),
    status: formData.get("status"),
    reason: formData.get("reason") ?? undefined,
  });
  if (!parsed.success) return { ok: false, message: "That change isn't valid." };
  const { bookingId, status, reason } = parsed.data;

  try {
    const updated = await db.transaction(async (tx) => {
      const [row] = await tx
        .update(bookings)
        .set(
          status === "cancelled"
            ? {
                status,
                cancelledAt: sql`now()`,
                cancelledBy: admin.id,
                cancelReason: reason || DEFAULT_CANCEL_REASON,
              }
            : { status },
        )
        .where(and(eq(bookings.id, bookingId), eq(bookings.status, "confirmed")))
        .returning({ id: bookings.id });
      if (!row) return false;
      await tx.insert(auditLogs).values({
        actorId: admin.id,
        action: `booking.${status}`,
        entity: "bookings",
        entityId: row.id,
        metadata: { from: "confirmed", to: status },
      });
      return true;
    });
    if (!updated) {
      return {
        ok: false,
        message: "This booking was already updated. Refresh to see its current status.",
      };
    }
  } catch (error) {
    console.error("[admin] status update failed:", dbErrorCode(error) ?? "unknown");
    return { ok: false, message: "Something went wrong. Please try again." };
  }

  revalidatePath("/admin");
  return { ok: true, message: "Saved." };
}
