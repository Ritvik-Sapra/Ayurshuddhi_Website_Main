import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

/**
 * A Drizzle client bound to the schema. The app passes its validated connection string (and, if it
 * wants more than one connection, `max`); this package never reads the environment itself.
 */
export function createDb(url: string, { max = 1 }: { max?: number } = {}) {
  const client = postgres(url, {
    prepare: false, // required for the Supabase pooler
    max, // default 1: one connection per serverless instance (the website); the admin app asks for a few
    // Reconnect quickly after a failed connect. The default backoff grows to 20s, and with a single
    // connection every later request on this instance would wait behind it.
    backoff: (attempt: number) => Math.min(0.05 * 2 ** attempt, 1),
  });

  return drizzle(client, { schema });
}
