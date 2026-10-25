import { z } from "zod";
import { emailField } from "./email";
import { turnstileTokenField } from "./turnstile";

const encoder = new TextEncoder();

/** One line of the password rule: shown as a checklist item by the forms and enforced by `passwordSchema`. */
export type PasswordRule = {
  id: "min" | "max" | "letter" | "number";
  /** What the checklist shows. */
  label: string;
  /** What the schema reports when the rule fails. */
  message: string;
  test: (password: string) => boolean;
};

export const PASSWORD_MIN = 10;
export const PASSWORD_MAX = 72;
const BYTES_MESSAGE =
  "Password is too long: it can be at most 72 bytes, and some characters take more than one";

/**
 * The one password rule, read by the sign-up and reset forms (the live checklist) and by the
 * schema their server actions re-check. 10 to 72 characters, and at most 72 BYTES: bcrypt, which
 * Supabase Auth uses, only reads the first 72 bytes, and Supabase rejects anything longer, so a
 * password in Hindi or with emoji (3 to 4 bytes per character) can be too long well before 72
 * characters. At least one letter and one number; symbols are allowed, not required. Never
 * trimmed: spaces are part of the password. (Sign-in does not use this: older passwords must
 * still work.)
 */
export const PASSWORD_RULES: readonly PasswordRule[] = [
  {
    id: "min",
    label: `At least ${PASSWORD_MIN} characters`,
    message: `Password must be at least ${PASSWORD_MIN} characters`,
    test: (password) => password.length >= PASSWORD_MIN,
  },
  {
    id: "max",
    label: `No more than ${PASSWORD_MAX} characters`,
    message: `Password must be ${PASSWORD_MAX} characters or fewer`,
    test: (password) =>
      password.length <= PASSWORD_MAX && encoder.encode(password).length <= PASSWORD_MAX,
  },
  {
    id: "letter",
    label: "At least one letter",
    message: "Password must include a letter",
    test: (password) => /\p{L}/u.test(password),
  },
  {
    id: "number",
    label: "At least one number",
    message: "Password must include a number",
    test: (password) => /\p{Nd}/u.test(password),
  },
];

export const passwordSchema = z.string().superRefine((password, ctx) => {
  for (const rule of PASSWORD_RULES) {
    if (rule.test(password)) continue;
    // Within 72 characters but over 72 bytes: say bytes, so the limit is not a mystery.
    const bytesOnly = rule.id === "max" && password.length <= PASSWORD_MAX;
    ctx.addIssue({ code: "custom", message: bytesOnly ? BYTES_MESSAGE : rule.message });
  }
});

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
