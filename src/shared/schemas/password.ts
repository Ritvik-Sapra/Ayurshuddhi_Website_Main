import { z } from "zod";

/** 10 to 72 characters (72 is bcrypt's limit, which Supabase Auth uses). */
export const passwordSchema = z
  .string()
  .min(10, "Password must be at least 10 characters")
  .max(72, "Password must be 72 characters or fewer");

const emailField = z
  .string()
  .trim()
  .min(1, "Please enter your email address")
  .max(200)
  .pipe(z.email("Please enter a valid email address"));

export const forgotPasswordSchema = z.object({ email: emailField });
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
