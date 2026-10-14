import { z } from "zod";
import { consentField } from "@/shared/schemas/consent";
import { phonePattern } from "@/shared/schemas/phone";

/**
 * What every account needs before it can book or contact the clinic: name, phone and consent to
 * the current Terms & Conditions and Privacy Policy. Finishing a Google sign-up asks for all three.
 */
export const completeProfileSchema = z.object({
  fullName: z.string().trim().min(2, "Please enter your full name").max(100),
  phone: z.string().trim().regex(phonePattern, "Please enter a valid phone number"),
  consent: consentField,
});

/** Form values: the checkbox starts unticked, so its input type is boolean. */
export type CompleteProfileFormValues = Omit<z.input<typeof completeProfileSchema>, "consent"> & {
  consent: boolean;
};
export type CompleteProfileInput = z.output<typeof completeProfileSchema>;
