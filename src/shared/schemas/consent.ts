import { z } from "zod";

export const CONSENT_REQUIRED_MESSAGE =
  "Please tick the box to accept the Terms & Conditions and Privacy Policy";

/**
 * The consent checkbox. Only an explicit `true` passes: no default, no string "true" from a URL
 * or form post, no other truthy value.
 */
export const consentField = z.literal(true, CONSENT_REQUIRED_MESSAGE);

export const grantConsentSchema = z.object({ consent: consentField });
export type GrantConsentInput = z.infer<typeof grantConsentSchema>;
