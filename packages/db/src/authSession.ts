import "server-only";
import { sql } from "drizzle-orm";
import type { createDb } from "./client";

/** Pass verified claims and the getUser() identity. Revoked JWTs can outlive their session. */
export async function hasAuthSession(
  db: ReturnType<typeof createDb>,
  claims: { sub?: unknown; session_id?: unknown } | undefined,
  userId: string,
): Promise<boolean> {
  const id = claims?.session_id;
  if (
    claims?.sub !== userId ||
    typeof id !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
  )
    return false;
  const rows = await db.execute(sql`
    select 1 from auth.sessions where id = ${id}::uuid and user_id = ${userId}::uuid limit 1
  `);
  return rows.length > 0;
}
