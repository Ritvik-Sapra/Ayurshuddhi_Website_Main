import { z } from "zod";
import { completeProfileSchema } from "@/shared/schemas/completeProfile";

/** Email sign-up: the profile details and terms agreement, plus credentials. */
export const signUpSchema = completeProfileSchema.extend({
  email: z.email("Please enter a valid email address").max(200),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password must be 128 characters or fewer"),
});

export type SignUpInput = z.infer<typeof signUpSchema>;
