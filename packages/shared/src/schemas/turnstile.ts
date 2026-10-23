import { z } from "zod";
import { BOT_CHECK_FAILED_MESSAGE } from "../constants";

/**
 * The Cloudflare Turnstile token the widget puts in every protected form. Single-use: the server
 * verifies it with Cloudflare before doing anything else (see backend/services/spam.ts).
 */
export const turnstileTokenField = z
  .string(BOT_CHECK_FAILED_MESSAGE)
  .min(1, BOT_CHECK_FAILED_MESSAGE)
  .max(2048, BOT_CHECK_FAILED_MESSAGE);

/** True when validation failed because the token is missing or malformed (answer: bot check failed). */
export const botCheckMissing = (error: z.ZodError) =>
  error.issues.some((issue) => issue.path[0] === "turnstileToken");
