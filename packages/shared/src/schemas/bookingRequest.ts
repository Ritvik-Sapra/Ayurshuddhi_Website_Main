import { z } from "zod";
import { BOOKING_MAX_DAYS_AHEAD } from "../constants";
import { addDays, clinicToday, isIsoDate } from "../dates";
import { indianMobileSchema } from "./phone";
import { turnstileTokenField } from "./turnstile";

export const CONSULTATION_TYPES = ["in_person", "online_video"] as const;
export type ConsultationType = (typeof CONSULTATION_TYPES)[number];

export const NOTES_MAX = 500;
/** Matches the bookings.patient_name and patient_email checks. */
export const PATIENT_NAME_MAX = 120;
export const PATIENT_EMAIL_MAX = 254;

export const BOOKING_CONSENT_MESSAGE =
  "Please tick the box to let us use your details for this booking";

/** The bookable date range, in the clinic's time zone: today to today + 60 days. */
export function bookingDateRange(now: Date = new Date()) {
  const min = clinicToday(now);
  return { min, max: addDays(min, BOOKING_MAX_DAYS_AHEAD) };
}

/** A service slug as stored in services.slug; the server looks the service up by it. */
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const emailFormat = z.email();

/**
 * The fields a patient fills in on /book. Guests and signed-in members send the same thing; the
 * server works out the service, price, practitioner and end time itself.
 */
export const bookingFieldsSchema = z.object({
  serviceSlug: z.string().max(100).regex(SLUG, "Please choose a service"),
  /** The day picked, YYYY-MM-DD in clinic time. */
  date: z
    .string()
    .refine(isIsoDate, "Please choose a date")
    .refine((value) => {
      const { min, max } = bookingDateRange();
      return value >= min && value <= max;
    }, `Please choose a date between today and ${BOOKING_MAX_DAYS_AHEAD} days from now`),
  /** A slot's start, exactly as GET /api/availability returned it. */
  startsAt: z.iso.datetime("Please choose a time"),
  name: z
    .string()
    .trim()
    .min(2, "Please enter your full name")
    .max(PATIENT_NAME_MAX, `Please keep your name under ${PATIENT_NAME_MAX} characters`),
  /** Accepts 10 digits or +91 with optional spaces or dashes; becomes +91XXXXXXXXXX. */
  phone: indianMobileSchema,
  email: z
    .string()
    .trim()
    .max(PATIENT_EMAIL_MAX, "Please enter a shorter email address")
    .refine(
      (value) => value === "" || emailFormat.safeParse(value).success,
      "Please enter a valid email address",
    )
    .optional()
    .transform((value) => value || undefined),
  notes: z
    .string()
    .trim()
    .max(NOTES_MAX, `Please keep notes under ${NOTES_MAX} characters`)
    .optional()
    .transform((value) => value || undefined),
  /** Only an explicit `true` passes: the checkbox starts unticked. */
  consent: z.literal(true, BOOKING_CONSENT_MESSAGE),
  /** Honeypot. Real visitors never see or fill this field. */
  website: z.string().max(200).optional(),
  /** Cloudflare Turnstile token from the widget on the form. */
  turnstileToken: turnstileTokenField,
});

/** POST /api/book: the fields plus what the form adds when it submits. */
export const bookingRequestSchema = bookingFieldsSchema.extend({
  /** Made once per form view (crypto.randomUUID()) and reused for every retry of that submission. */
  idempotencyKey: z.uuid(),
});

/** Form values: the consent checkbox starts unticked, so its input type is boolean. */
export type BookingFormValues = Omit<z.input<typeof bookingFieldsSchema>, "consent"> & {
  consent: boolean;
};
export type BookingFields = z.output<typeof bookingFieldsSchema>;
export type BookingRequest = z.output<typeof bookingRequestSchema>;

/** What POST /api/book returns for a booking. Never the raw row. */
export type BookingConfirmation = {
  reference: string;
  serviceName: string;
  /** ISO timestamps. */
  startsAt: string;
  endsAt: string;
};

/** POST /api/book 409: the slot went to someone else between loading and booking. */
export const SLOT_TAKEN = {
  code: "SLOT_TAKEN",
  message: "That slot was just taken. Please pick another time.",
} as const;
