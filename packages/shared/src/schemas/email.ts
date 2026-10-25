import { z } from "zod";
import { LIMITS } from "./limits";

/** An email address typed by a visitor: trimmed, present, at most 254 characters, and well formed. */
export const emailField = z
  .string()
  .trim()
  .min(1, "Please enter your email address")
  .max(LIMITS.EMAIL, `Please keep your email under ${LIMITS.EMAIL} characters`)
  .pipe(z.email("Please enter a valid email address"));
