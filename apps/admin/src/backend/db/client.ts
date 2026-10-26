import "server-only";
import { createDb } from "@ayurshuddhi/db/client";
import { dbPoolMax, env } from "@/backend/env";

export const db = createDb(env.DATABASE_URL, { max: dbPoolMax });
