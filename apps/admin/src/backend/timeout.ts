/**
 * Bounded waits. Pure (no env, no server-only) so tests can import it.
 */

/** How long each kind of call may take before the page gives up on it. */
export const TIMEOUTS = {
  /** A database query. */
  db: 5_000,
  /** A Supabase Auth call (getClaims, getUser). */
  auth: 5_000,
  /** A call to the Vercel API. */
  vercel: 4_000,
  /** A whole page section (all its queries together). */
  section: 5_000,
} as const;

export class TimeoutError extends Error {
  constructor(what: string, ms: number) {
    super(`${what} timed out after ${ms} ms`);
    this.name = "TimeoutError";
  }
}

/**
 * Resolves with `work`, or rejects with a TimeoutError after `ms`. It does not cancel `work`:
 * a database query goes on in the background until the server ends it, so keep `ms` short and the
 * pool large enough that one stuck query cannot starve the rest.
 */
export function withTimeout<T>(work: PromiseLike<T>, ms: number, what: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new TimeoutError(what, ms)), ms);
  });
  return Promise.race([Promise.resolve(work), limit]).finally(() => clearTimeout(timer));
}
