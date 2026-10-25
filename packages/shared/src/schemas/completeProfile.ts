import { z } from "zod";
import { consentField } from "./consent";
import { indianMobileSchema } from "./phone";
import { personName } from "./safeText";

/**
 * What every account needs before it can book or contact the clinic: name, phone and consent to
 * the current Terms & Conditions and Privacy Policy. Finishing a Google sign-up asks for all three.
 */
export const completeProfileSchema = z.object({
  fullName: personName(100),
  /** Parsed to +91XXXXXXXXXX. */
  phone: indianMobileSchema,
  consent: consentField,
});

/** Form values: the checkbox starts unticked, so its input type is boolean. */
export type CompleteProfileFormValues = Omit<z.input<typeof completeProfileSchema>, "consent"> & {
  consent: boolean;
};
export type CompleteProfileInput = z.output<typeof completeProfileSchema>;
