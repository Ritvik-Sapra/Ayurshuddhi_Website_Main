import { z } from "zod";

const isRealDate = (s: string) => {
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
};

export const availabilityQuerySchema = z.object({
  practitionerId: z.string().uuid(),
  serviceId: z.string().uuid(),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .refine(isRealDate, "Invalid date"),
});

/** GET /api/availability/days: which of the next 14 clinic days have an open slot. */
export const availabilityDaysQuerySchema = availabilityQuerySchema.omit({ date: true });
