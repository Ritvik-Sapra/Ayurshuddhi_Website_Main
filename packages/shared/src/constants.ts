export const CONTACT_SUBJECTS = [
  "General Inquiry",
  "Book a Consultation",
  "Therapy Question",
  "Feedback",
  "Other",
] as const;

/** Shown after a booking request is sent: the clinic confirms by phone or email. */
export const CLINIC_RESPONSE_TEXT = "We will contact you shortly";

/** How far ahead a consultation can be requested. */
export const BOOKING_MAX_DAYS_AHEAD = 90;

/** The clinic's time zone; booking dates are calendar days here. */
export const CLINIC_TIME_ZONE = "Asia/Kolkata";

/**
 * Versions of the Terms & Conditions and Privacy Policy, as their publication dates (YYYY-MM-DD).
 * Bump one when its text changes in a way members must accept again: consent given to an older
 * version no longer counts, so members are asked to accept the new one before booking or
 * contacting the clinic.
 */
export const TERMS_VERSION = "2026-10-14";
export const PRIVACY_VERSION = "2026-10-14";

export const CONSENT_ACTIONS = ["granted", "withdrawn"] as const;
export type ConsentAction = (typeof CONSENT_ACTIONS)[number];

/** Where a consent change was made (consent_logs.source). */
export const CONSENT_SOURCES = ["signup", "complete_profile", "profile"] as const;
export type ConsentSource = (typeof CONSENT_SOURCES)[number];
