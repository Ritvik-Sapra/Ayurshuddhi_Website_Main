import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

/**
 * A Drizzle client bound to the schema. The app passes its validated connection string; this
 * package never reads the environment itself.
 */
export function createDb(url: string) {
  const client = postgres(url, {
    prepare: false, // required for the Supabase pooler
    max: 1, // one connection per serverless instance
    // Reconnect quickly after a failed connect. The default backoff grows to 20s, and with a single
    // connection every later request on this instance would wait behind it.
    backoff: (attempt: number) => Math.min(0.05 * 2 ** attempt, 1),
  });

  return drizzle(client, { schema });
}
