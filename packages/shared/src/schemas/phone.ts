import { z } from "zod";

/** Loose phone check for profile and contact forms: optional leading +, then 8 to 17 digits, spaces or dashes. */
export const phonePattern = /^\+?[0-9][0-9\s-]{7,17}$/;

/** Indian mobile number as stored: +91 then 10 digits starting 6-9 (matches the DB check). */
export const INDIAN_MOBILE = /^\+91[6-9][0-9]{9}$/;

/**
 * Normalises "9876543210", "+91 98765 43210" or "+91-9876543210" to "+919876543210".
 * Returns null for anything that is not an Indian mobile number.
 */
export function normaliseIndianMobile(value: string): string | null {
  const compact = value.trim().replace(/[\s-]/g, "");
  const digits = compact.startsWith("+91") ? compact.slice(3) : compact;
  return /^[6-9][0-9]{9}$/.test(digits) ? `+91${digits}` : null;
}

/** A form field holding an Indian mobile number: normalised to +91XXXXXXXXXX, or an error. */
export const indianMobileSchema = z.string().transform((value, ctx) => {
  const phone = normaliseIndianMobile(value);
  if (!phone) {
    ctx.addIssue({ code: "custom", message: "Please enter a 10-digit Indian mobile number" });
    return z.NEVER;
  }
  return phone;
});
