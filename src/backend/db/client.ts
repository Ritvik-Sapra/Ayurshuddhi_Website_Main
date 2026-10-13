import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { env } from "@/backend/env";
import * as schema from "./schema";

const client = postgres(env.DATABASE_URL, {
  prepare: false, // required for the Supabase pooler
  max: 1, // one connection per serverless instance
  // Reconnect quickly after a failed connect. The default backoff grows to 20s, and with a single
  // connection every later request on this instance would wait behind it.
  backoff: (attempt: number) => Math.min(0.05 * 2 ** attempt, 1),
});

export const db = drizzle(client, { schema });
