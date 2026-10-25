import "server-only";
import { dbErrorCode } from "@ayurshuddhi/db/errors";
import { formatClinicDay, formatClinicTime } from "@ayurshuddhi/shared/dates";
import { env } from "@/backend/env";
import { sendEmail, type OutgoingEmail } from "@/backend/services/email";
import { recordNotification } from "@/backend/services/notificationLog";

/** The clinic's contact details, passed in by the route from content/site.ts (backend can't import frontend). */
export type ClinicContact = {
  phone: string;
  email: string;
  address: { line: string };
};

/**
 * Sends one email and logs the outcome in `notification_log` (provider code only). Never throws
 * and logs no body, name, address or phone: callers run it inside `after()`.
 */
async function deliver(
  entry: { userId: string; bookingId?: string; template: string } & OutgoingEmail,
): Promise<void> {
  const { userId, bookingId, template, ...email } = entry;
  const result = await sendEmail(email);
  if (!result.ok) console.error(`[${template}] not sent:`, result.error);
  try {
    await recordNotification({
      userId,
      bookingId,
      template,
      status: result.ok ? "sent" : "failed",
      providerId: result.ok ? result.id : undefined,
      error: result.ok ? undefined : result.error,
    });
  } catch (error) {
    console.error(
      `[${template}] could not write notification_log:`,
      dbErrorCode(error) ?? "unknown",
    );
  }
}

/** Tells the clinic about a saved contact message. `userId` is the verified member. */
export async function sendContactNotification(message: {
  userId: string;
  fullName: string;
  email: string;
  phone?: string;
  subject: string;
  message: string;
}): Promise<void> {
  await deliver({
    userId: message.userId,
    template: "contact_clinic_alert",
    to: env.CONTACT_TO_EMAIL,
    replyTo: message.email,
    subject: "New contact message",
    text: [
      `Name: ${message.fullName}`,
      `Email: ${message.email}`,
      `Phone: ${message.phone || "-"}`,
      `Topic: ${message.subject}`,
      "",
      message.message,
    ].join("\n"),
  });
}

/** What both booking emails say, all read back from the stored booking, never the request. */
export type BookedConsultation = {
  userId: string;
  bookingId: string;
  reference: string;
  patientName: string;
  patientPhone: string;
  patientEmail: string | null;
  serviceName: string;
  /** ISO instant. */
  startsAt: string;
  hasNotes: boolean;
};

/** Clinic alert plus patient confirmation for a booking that has just committed. */
export async function sendBookingNotifications(
  booking: BookedConsultation,
  clinic: ClinicContact,
): Promise<void> {
  const when = [
    `Date: ${formatClinicDay(booking.startsAt)}`,
    `Time: ${formatClinicTime(booking.startsAt)} IST`,
  ];
  const common = { userId: booking.userId, bookingId: booking.bookingId };

  await Promise.all([
    deliver({
      ...common,
      template: "booking_clinic_alert",
      to: env.CONTACT_TO_EMAIL,
      subject: "New booking",
      // No notes: they may hold health details. Only say whether any were left.
      text: [
        `Patient: ${booking.patientName}`,
        `Phone: ${booking.patientPhone}`,
        `Service: ${booking.serviceName}`,
        ...when,
        `Reference: ${booking.reference}`,
        `Notes: ${booking.hasNotes ? "The patient left notes" : "None"}`,
      ].join("\n"),
    }),
    booking.patientEmail
      ? deliver({
          ...common,
          template: "booking_confirmation",
          to: booking.patientEmail,
          replyTo: env.CONTACT_TO_EMAIL,
          subject: "Your AyurShuddhi Wellness booking",
          text: [
            `Hello ${booking.patientName},`,
            "",
            "Your consultation is booked.",
            "",
            `Service: ${booking.serviceName}`,
            ...when,
            `Reference: ${booking.reference}`,
            "Payment: pay at the clinic.",
            "",
            "AyurShuddhi Wellness",
            clinic.address.line,
            `Phone: ${clinic.phone}`,
            `Email: ${clinic.email}`,
            "",
            "To change or cancel, please call or write to us.",
          ].join("\n"),
        })
      : Promise.resolve(),
  ]);
}
