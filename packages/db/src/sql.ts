import "server-only";
import { sql, type AnyColumn } from "drizzle-orm";

/** A timestamptz column as "2026-10-22T04:30:00Z", the format GET /api/availability returns. */
export const isoUtc = (column: AnyColumn) =>
  sql<string>`to_char(${column} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')`;
