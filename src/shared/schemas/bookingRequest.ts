import { z } from "zod";
import { BOOKING_MAX_DAYS_AHEAD } from "@/shared/constants";
import { addDays, clinicToday, isIsoDate } from "@/shared/dates";
import { serviceSlugSchema } from "@/shared/services";
import { normaliseIndianMobile } from "@/shared/schemas/phone";

export const TIME_WINDOWS = ["morning", "afternoon", "evening", "any"] as const;
export type TimeWindow = (typeof TIME_WINDOWS)[number];

export const CONSULTATION_TYPES = ["in_person", "online_video"] as const;
export type ConsultationType = (typeof CONSULTATION_TYPES)[number];

export const NOTES_MAX = 500;

/** The bookable date range, in the clinic's time zone: today to today + 90 days. */
export function bookingDateRange(now: Date = new Date()) {
  const min = clinicToday(now);
  return { min, max: addDays(min, BOOKING_MAX_DAYS_AHEAD) };
}

/**
 * A consultation request. The clinic confirms it by phone or email; nothing is booked or paid
 * here. The email is not part of it: the server takes it from the signed-in account.
 */
export const bookingRequestSchema = z.object({
  service: serviceSlugSchema,
  preferredDate: z
    .string()
    .refine(isIsoDate, "Please choose a preferred date")
    .refine((value) => {
      const { min, max } = bookingDateRange();
      return value >= min && value <= max;
    }, `Please choose a date between today and ${BOOKING_MAX_DAYS_AHEAD} days from now`),
  timeWindow: z.enum(TIME_WINDOWS, "Please choose a time of day"),
  consultationType: z.enum(CONSULTATION_TYPES, "Please choose in person or online"),
  contactName: z
    .string()
    .trim()
    .min(2, "Please enter your full name")
    .max(80, "Please keep your name under 80 characters"),
  /** Accepts 10 digits or +91 with optional spaces or dashes; becomes +91XXXXXXXXXX. */
  contactPhone: z.string().transform((value, ctx) => {
    const phone = normaliseIndianMobile(value);
    if (!phone) {
      ctx.addIssue({ code: "custom", message: "Please enter a 10-digit Indian mobile number" });
      return z.NEVER;
    }
    return phone;
  }),
  notes: z
    .string()
    .trim()
    .max(NOTES_MAX, `Please keep notes under ${NOTES_MAX} characters`)
    .optional()
    .transform((value) => value || undefined),
  /** Honeypot. Real visitors never see or fill this field. */
  website: z.string().max(200).optional(),
});

export type BookingRequestFormValues = z.input<typeof bookingRequestSchema>;
export type BookingRequest = z.output<typeof bookingRequestSchema>;
