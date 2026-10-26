import { z } from "zod";

/** A count Vercel may send as a number, `null` or not at all: all three are read as a number (0). */
const count = z
  .number()
  .nullish()
  .transform((value) => value ?? 0);

/** `visits/count`: only the two totals the Analytics page shows are checked; anything else is ignored. */
export const countSchema = z.object({
  data: z.looseObject({ pageviews: count, visitors: count }),
});

/**
 * `visits/aggregate`: a list of rows, each read for `visitors` (always shown) and `pageviews` (kept
 * as sent, so a response without any can be told apart from a day with none). Dimension fields
 * (`timestamp`, `requestPath`, ...) pass through and are read where they are used.
 */
export const rowsSchema = z.object({
  data: z.array(z.looseObject({ visitors: count, pageviews: z.number().nullish() })),
});

export type CountData = z.infer<typeof countSchema>["data"];
export type AggregateRow = z.infer<typeof rowsSchema>["data"][number];
