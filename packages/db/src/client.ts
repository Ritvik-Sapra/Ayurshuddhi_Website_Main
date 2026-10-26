import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { clientOptions, type DbOptions } from "./options";
import * as schema from "./schema";

/**
 * A Drizzle client bound to the schema. The app passes its validated connection string (and, if it
 * wants more than one connection or its own timeouts, `options`); this package never reads the
 * environment itself.
 */
export function createDb(url: string, options: DbOptions = {}) {
  return drizzle(postgres(url, clientOptions(options)), { schema });
}
