import "server-only";
import { createHash } from "node:crypto";
import { sql } from "drizzle-orm";
import type { createDb } from "./client";
import { dbErrorCode } from "./errors";

/** `max` hits per `windowMs`; the default is 5 per 10 minutes. */
export type RateLimit = { max: number; windowMs: number };

/** "unavailable": the counter could not be read or written. Callers refuse the request then (fail closed). */
export type RateLimitResult = "ok" | "limited" | "unavailable";

const DEFAULT_LIMIT: RateLimit = { max: 5, windowMs: 10 * 60 * 1000 };

/** "<scope>:<sha-256 of the subject>": no IP or email address sits readable in the table. */
const keyFor = (scope: string, subject: string) =>
  `${scope}:${createHash("sha256").update(subject).digest("hex")}`;

/**
 * Counts one hit for each of `subjects` (e.g. `ip:1.2.3.4`, `email:a@b.c`) under `scope` and says
 * whether any of them is now over `limit`. All counters are bumped in one atomic upsert on the
 * shared Postgres (docs/sql/rate-limits.sql), so every Vercel instance sees the same counts and a
 * cold start forgets nothing. Windows are fixed: a counter restarts when the window it was
 * created in ends. A request that is over the limit still counts, as before.
 */
export async function checkRateLimit(
  db: ReturnType<typeof createDb>,
  scope: string,
  subjects: string[],
  limit: RateLimit = DEFAULT_LIMIT,
): Promise<RateLimitResult> {
  const keys = [...new Set(subjects.map((subject) => keyFor(scope, subject)))];
  const windowSeconds = Math.max(1, Math.ceil(limit.windowMs / 1000));
  try {
    const rows = await db.execute<{ count: number }>(sql`
      insert into rate_limits (key, window_start, count)
      select k, to_timestamp(floor(extract(epoch from now()) / ${windowSeconds}::int) * ${windowSeconds}::int), 1
      from (values ${sql.join(
        keys.map((key) => sql`(${key}::text)`),
        sql`, `,
      )}) as t(k)
      on conflict (key, window_start) do update set count = rate_limits.count + 1
      returning count
    `);
    return Array.from(rows).some((row) => Number(row.count) > limit.max) ? "limited" : "ok";
  } catch (error) {
    // Code only: the message can carry the key. A failing counter must not become "no limit".
    console.error("[rate-limit] failed:", dbErrorCode(error) ?? "unknown");
    return "unavailable";
  }
}
