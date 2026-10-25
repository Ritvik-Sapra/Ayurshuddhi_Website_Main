import { z } from "zod";
import { completeProfileSchema } from "./completeProfile";
import { emailField } from "./email";
import { passwordSchema } from "./password";
import { turnstileTokenField } from "./turnstile";

/**
 * Email sign-up: the profile details plus credentials. There is no consent checkbox: creating the
 * account is the agreement (the form says so next to the button), and it is recorded once the
 * email is confirmed (see /auth/confirm). Google sign-ups tick the box on the next step instead.
 */
export const signUpSchema = completeProfileSchema.omit({ consent: true }).extend({
  email: emailField,
  password: passwordSchema,
  /** Honeypot. Real visitors never see or fill this field; bots do. */
  website: z.string().max(200).optional(),
  turnstileToken: turnstileTokenField,
});

export type SignUpInput = z.output<typeof signUpSchema>;

/**
 * What the sign-up form checks before it submits: the server schema plus the retyped password.
 * The server action keeps using `signUpSchema` (every password rule is enforced there too); the
 * retyped copy is only a typo guard and is never sent on.
 */
export const signUpFormSchema = signUpSchema
  .extend({ confirmPassword: z.string().min(1, "Please re-enter your password") })
  .refine((values) => values.password === values.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });
export type SignUpFormValues = z.input<typeof signUpFormSchema>;
