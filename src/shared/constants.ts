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
