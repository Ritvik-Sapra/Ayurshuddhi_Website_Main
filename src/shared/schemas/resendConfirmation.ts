import { z } from "zod";
import { forgotPasswordSchema } from "@/shared/schemas/password";

/** Asking for a new sign-up confirmation email: just the address. */
export const resendConfirmationSchema = forgotPasswordSchema;
export type ResendConfirmationInput = z.infer<typeof resendConfirmationSchema>;
