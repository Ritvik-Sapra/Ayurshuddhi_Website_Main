import { z } from "zod";
import { completeProfileSchema } from "@/shared/schemas/completeProfile";
import { passwordSchema } from "@/shared/schemas/password";

/** Email sign-up: the profile details and consent, plus credentials. */
export const signUpSchema = completeProfileSchema.extend({
  email: z.email("Please enter a valid email address").max(200),
  password: passwordSchema,
});

export type SignUpFormValues = Omit<z.input<typeof signUpSchema>, "consent"> & {
  consent: boolean;
};
export type SignUpInput = z.output<typeof signUpSchema>;
