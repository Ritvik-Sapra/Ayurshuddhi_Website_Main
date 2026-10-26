/**
 * Pure (no env, no server-only) so tests can import it; `result.ts` is the server-only door to it.
 */
/** Vercel answered, but not with a 2xx. Carries only the status: never the URL, query or body. */
export class VercelHttpError extends Error {
  constructor(readonly status: number) {
    super(`Vercel answered ${status}`);
    this.name = "VercelHttpError";
  }
}

/**
 * A metric that loaded, or one that could not (each Analytics section copes with that alone).
 * `status` is the HTTP status when Vercel answered with an error, else null (network, timeout,
 * unreadable answer).
 */
export type Result<T> = { ok: true; data: T } | { ok: false; status: number | null };

export const unavailable: Result<never> = { ok: false, status: null };

/**
 * Runs a metric query; any failure becomes "unavailable". Logs the error name and, when there is
 * one, the HTTP status: nothing else (no URL, token, body or message).
 */
export async function safely<T>(run: () => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, data: await run() };
  } catch (error) {
    const status = error instanceof VercelHttpError ? error.status : null;
    console.error(
      `[metrics] unavailable: ${error instanceof Error ? error.name : "unknown"} status=${status ?? "none"}`,
    );
    return { ok: false, status };
  }
}

/** A promise that settled either way, as a Result: one rejected call never takes a section down. */
export async function settled<T>(promise: Promise<Result<T>>): Promise<Result<T>> {
  const [outcome] = await Promise.allSettled([promise]);
  return outcome.status === "fulfilled" ? outcome.value : unavailable;
}
