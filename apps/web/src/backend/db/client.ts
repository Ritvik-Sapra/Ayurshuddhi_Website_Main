import "server-only";
import { createDb } from "@ayurshuddhi/db/client";
import { env } from "@/backend/env";

export const db = createDb(env.DATABASE_URL);
