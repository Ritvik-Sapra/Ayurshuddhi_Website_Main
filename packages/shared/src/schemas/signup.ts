import { z } from "zod";
import { completeProfileSchema } from "./completeProfile";
import { passwordSchema } from "./password";
import { turnstileTokenField } from "./turnstile";

/**
 * Email sign-up: the profile details plus credentials. There is no consent checkbox: creating the
 * account is the agreement (the form says so next to the button), and it is recorded once the
 * email is confirmed (see /auth/confirm). Google sign-ups tick the box on the next step instead.
 */
export const signUpSchema = completeProfileSchema.omit({ consent: true }).extend({
  email: z.email("Please enter a valid email address").max(200),
  password: passwordSchema,
  /** Honeypot. Real visitors never see or fill this field; bots do. */
  website: z.string().max(200).optional(),
  turnstileToken: turnstileTokenField,
});

export type SignUpFormValues = z.input<typeof signUpSchema>;
export type SignUpInput = z.output<typeof signUpSchema>;
