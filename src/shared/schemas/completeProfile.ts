import { z } from "zod";
import { phonePattern } from "@/shared/schemas/phone";

/**
 * What every account needs: name, phone and agreement to the Terms of Service and Privacy Policy.
 * Finishing a Google sign-up asks for all three, since OAuth provides none of them.
 */
export const completeProfileSchema = z.object({
  fullName: z.string().trim().min(2, "Please enter your full name").max(100),
  phone: z.string().trim().regex(phonePattern, "Please enter a valid phone number"),
  terms: z.boolean().refine((accepted) => accepted, {
    message: "Please accept the Terms of Service and Privacy Policy",
  }),
});

export type CompleteProfileInput = z.infer<typeof completeProfileSchema>;
