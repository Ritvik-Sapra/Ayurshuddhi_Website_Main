import { z } from "zod";
import { turnstileTokenField } from "./turnstile";

const encoder = new TextEncoder();

/**
 * The one password rule, used by the sign-up and reset forms (browser) and their server actions.
 * 10 to 72 characters, and at most 72 BYTES: bcrypt, which Supabase Auth uses, only reads the
 * first 72 bytes, and Supabase rejects anything longer, so a password in Hindi or with emoji
 * (3 to 4 bytes per character) can be too long well before 72 characters. Never trimmed: spaces
 * are part of the password. (Sign-in does not use this: older passwords must still work.)
 */
export const passwordSchema = z
  .string()
  .min(10, "Password must be at least 10 characters")
  .max(72, "Password must be 72 characters or fewer")
  .refine(
    (value) => value.length > 72 || encoder.encode(value).length <= 72,
    "Password is too long: it can be at most 72 bytes, and some characters take more than one",
  );

const emailField = z
  .string()
  .trim()
  .min(1, "Please enter your email address")
  .max(200)
  .pipe(z.email("Please enter a valid email address"));

/** Also the shape of a "resend the confirmation email" request (resendConfirmation.ts). */
export const forgotPasswordSchema = z.object({
  email: emailField,
  turnstileToken: turnstileTokenField,
});
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z
  .object({
    password: passwordSchema,
    confirmPassword: z.string().min(1, "Please re-enter your new password"),
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
