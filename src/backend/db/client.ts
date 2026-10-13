import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { env } from "@/backend/env";
import * as schema from "./schema";

const client = postgres(env.DATABASE_URL, {
  prepare: false, // required for the Supabase pooler
  max: 1, // one connection per serverless instance
});

export const db = drizzle(client, { schema });
