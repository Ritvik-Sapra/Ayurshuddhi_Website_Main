import { z } from "zod";
import { CONTACT_SUBJECTS } from "../constants";
import { phonePattern } from "./phone";
import { personName, safeText } from "./safeText";
import { turnstileTokenField } from "./turnstile";

export const contactSchema = z.object({
  fullName: personName(100),
  email: z.email("Please enter a valid email address").max(200),
  phone: z
    .string()
    .trim()
    .refine(
      (value) => value === "" || phonePattern.test(value),
      "Please enter a valid phone number",
    )
    .optional(),
  subject: z.enum(CONTACT_SUBJECTS, "Please choose a subject"),
  message: safeText({ multiline: true }).min(10, "Please write at least 10 characters").max(2000),
  /** Honeypot. Real visitors never see or fill this field. */
  website: z.string().max(0).optional(),
  turnstileToken: turnstileTokenField,
});

export type ContactInput = z.infer<typeof contactSchema>;
