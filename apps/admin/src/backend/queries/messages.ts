import "server-only";
import { count, desc, eq, ilike, or, sql } from "drizzle-orm";
import { z } from "zod";
import { contactMessages } from "@ayurshuddhi/db/schema";
import { db } from "@/backend/db/client";
import { PAGE_SIZE, isoUtc, likePattern } from "@/backend/queries/sql";

/** The /messages search params. Anything invalid falls back to its default instead of erroring. */
export const messageFiltersSchema = z.object({
  q: z.string().trim().max(100).catch(""),
  page: z.coerce.number().int().min(1).max(10_000).catch(1),
});
export type MessageFilters = z.infer<typeof messageFiltersSchema>;

/** One page of contact messages, newest first, plus how many match in all. */
export async function listMessages({ q, page }: MessageFilters) {
  const like = likePattern(q);
  const where = q
    ? or(
        ilike(contactMessages.name, like),
        ilike(contactMessages.email, like),
        ilike(contactMessages.phone, like),
        ilike(contactMessages.subject, like),
        ilike(contactMessages.message, like),
      )
    : undefined;

  const [rows, [total]] = await Promise.all([
    db
      .select({
        id: contactMessages.id,
        name: contactMessages.name,
        email: contactMessages.email,
        phone: contactMessages.phone,
        subject: contactMessages.subject,
        // The first 160 characters are plenty for a one-line preview.
        preview: sql<string>`left(${contactMessages.message}, 160)`,
        createdAt: isoUtc(contactMessages.createdAt),
      })
      .from(contactMessages)
      .where(where)
      .orderBy(desc(contactMessages.createdAt), desc(contactMessages.id))
      .limit(PAGE_SIZE)
      .offset((page - 1) * PAGE_SIZE),
    db.select({ value: count() }).from(contactMessages).where(where),
  ]);
  return { rows, total: total?.value ?? 0 };
}

/** One message in full, or null when the id matches nothing. */
export async function getMessage(id: string) {
  const [row] = await db
    .select({
      id: contactMessages.id,
      name: contactMessages.name,
      email: contactMessages.email,
      phone: contactMessages.phone,
      subject: contactMessages.subject,
      message: contactMessages.message,
      handled: contactMessages.handled,
      createdAt: isoUtc(contactMessages.createdAt),
    })
    .from(contactMessages)
    .where(eq(contactMessages.id, id))
    .limit(1);
  return row ?? null;
}
