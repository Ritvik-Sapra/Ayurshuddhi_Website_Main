import "server-only";

/**
 * The Postgres (or driver) error code behind `error`, e.g. "23505" or "ECONNREFUSED". Drizzle
 * wraps driver errors, so this follows `cause`. Safe to log: unlike messages, codes never echo
 * submitted values or connection details.
 */
export function dbErrorCode(error: unknown): string | undefined {
  for (let current = error; current && typeof current === "object";) {
    if ("code" in current && typeof current.code === "string") return current.code;
    current = "cause" in current ? current.cause : undefined;
  }
  return undefined;
}

/**
 * The constraint behind a Postgres violation, e.g. "bookings_idempotency_key_key". Like
 * `dbErrorCode`, it follows `cause`; names are schema identifiers, so they are safe to log too.
 */
export function dbErrorConstraint(error: unknown): string | undefined {
  for (let current = error; current && typeof current === "object";) {
    if ("constraint_name" in current && typeof current.constraint_name === "string") {
      return current.constraint_name;
    }
    current = "cause" in current ? current.cause : undefined;
  }
  return undefined;
}
