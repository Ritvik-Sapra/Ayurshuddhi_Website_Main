import { completeProfileSchema } from "@/shared/schemas/completeProfile";

/**
 * The details a member can change on /profile: name and phone, held to the same rules as when
 * the account is first completed. The email is the sign-in identity and is not editable here.
 */
export const profileDetailsSchema = completeProfileSchema.pick({ fullName: true, phone: true });

export type ProfileDetailsInput = {
  fullName: string;
  phone: string;
};
