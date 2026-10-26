import "server-only";
import { createDb } from "@ayurshuddhi/db/client";
import { dbPoolMax, env } from "@/backend/env";

/**
 * Timeouts for a pooled connection: give up connecting after 5 s, close one that sat idle for 20 s
 * (a serverless instance can be frozen for longer than the pooler keeps a client, and the next query
 * on that dead socket would otherwise wait for it), and retire any connection after 5 minutes.
 */
export const db = createDb(env.DATABASE_URL, {
  max: dbPoolMax,
  connectTimeoutSeconds: 5,
  idleTimeoutSeconds: 20,
  maxLifetimeSeconds: 300,
});
