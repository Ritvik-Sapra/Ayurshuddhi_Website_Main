import { z } from "zod";

/**
 * Loose phone check for the optional phone on the contact form: an optional +, then 10 to 15
 * digits, with single spaces or dashes allowed between them. Profiles and sign-up use
 * `indianMobileSchema` instead.
 */
export const phonePattern = /^\+?\d(?:[ -]*\d){9,14}$/;

/** Indian mobile number as stored: +91 then 10 digits starting 6-9 (matches the DB check). */
export const INDIAN_MOBILE = /^\+91[6-9][0-9]{9}$/;

/**
 * The one canonical form for an Indian mobile: +91 then the 10 digits (6-9 first). Accepts the
 * 10 digits alone, with a trunk 0, or with a 91, +91 or 0091 country code (and a 0 after it),
 * with spaces or dashes anywhere. Returns null for anything else, so "9876543210", "09876543210",
 * "919876543210", "0091 98765-43210" and "+91 0 9876543210" all give "+919876543210".
 */
export function normaliseIndianMobile(value: string): string | null {
  const match = /^(?:(?:\+|00)?91)?0?([6-9][0-9]{9})$/.exec(value.replace(/[\s-]/g, ""));
  return match ? `+91${match[1]}` : null;
}

/** "+919876543210" as people read it: "+91 98765 43210". Anything else is returned as stored. */
export function formatIndianMobile(phone: string): string {
  return INDIAN_MOBILE.test(phone) ? `+91 ${phone.slice(3, 8)} ${phone.slice(8)}` : phone;
}

/**
 * A phone field for the profile, complete-profile and sign-up forms: trimmed, then held to
 * `normaliseIndianMobile`, and parsed to its canonical +91XXXXXXXXXX form (13 characters, inside
 * the database's 10-16 check, so a saved profile can always book).
 */
export const indianMobileSchema = z
  .string()
  .trim()
  .transform((value, ctx) => {
    const phone = normaliseIndianMobile(value);
    if (phone === null) {
      ctx.issues.push({
        code: "custom",
        message: "Please enter a valid 10-digit Indian mobile number",
        input: value,
      });
      return z.NEVER;
    }
    return phone;
  });
