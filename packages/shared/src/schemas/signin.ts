import { z } from "zod";
import { emailField } from "./email";
import { turnstileTokenField } from "./turnstile";

export const signInSchema = z.object({
  email: emailField,
  /** Not trimmed or length-checked beyond "present": the server decides what a valid password is. */
  password: z.string().min(1, "Please enter your password").max(200),
  /** Sent to Supabase Auth as captchaToken, which checks it once its CAPTCHA protection is on. */
  turnstileToken: turnstileTokenField,
});

export type SignInInput = z.infer<typeof signInSchema>;
