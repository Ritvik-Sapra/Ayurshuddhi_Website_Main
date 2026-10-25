/** The one set of length limits for free text, shared by every Zod schema and form counter. Database CHECKs mirror them (docs/sql/limits.sql). */
export const LIMITS = {
  NAME: 80,
  EMAIL: 254,
  PHONE: 20,
  SUBJECT: 120,
  CONTACT_MESSAGE: 1000,
  NOTES: 500,
  CANCEL_REASON: 200,
  CLINIC_NOTES: 2000,
} as const;

/**
 * Length as the schemas count it: after `safeText` trims and normalises to NFC, in UTF-16 code
 * units (what Zod's `.max()` and `String.length` measure). The form counters use this too, so a
 * counter and a 400 can never disagree.
 */
export function countedLength(value: string): number {
  return value.trim().normalize("NFC").length;
}
