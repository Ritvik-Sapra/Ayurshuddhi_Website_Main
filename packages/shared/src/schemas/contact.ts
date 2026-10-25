import { z } from "zod";
import { CONTACT_SUBJECTS } from "../constants";
import { emailField } from "./email";
import { LIMITS } from "./limits";
import { phonePattern } from "./phone";
import { personName, safeText } from "./safeText";
import { turnstileTokenField } from "./turnstile";

export const contactSchema = z.object({
  fullName: personName(LIMITS.NAME),
  email: emailField,
  phone: z
    .string()
    .trim()
    .max(LIMITS.PHONE, "Please enter a valid phone number")
    .refine(
      (value) => value === "" || phonePattern.test(value),
      "Please enter a valid phone number",
    )
    .optional(),
  subject: z.enum(CONTACT_SUBJECTS, "Please choose a subject"),
  message: safeText({ multiline: true })
    .min(10, "Please write at least 10 characters")
    .max(
      LIMITS.CONTACT_MESSAGE,
      `Please keep your message under ${LIMITS.CONTACT_MESSAGE} characters`,
    ),
  /** Honeypot. Real visitors never see or fill this field. */
  website: z.string().max(0).optional(),
  turnstileToken: turnstileTokenField,
});

export type ContactInput = z.infer<typeof contactSchema>;
