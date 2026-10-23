import "server-only";

/** A metric that loaded, or one that could not (each Analytics section copes with that alone). */
export type Result<T> = { ok: true; data: T } | { ok: false };

export const unavailable: Result<never> = { ok: false };

/**
 * Runs a metric query; any failure becomes "unavailable". Logs the error name only, unless the
 * failure is expected (`quiet`).
 */
export async function safely<T>(run: () => Promise<T>, quiet = false): Promise<Result<T>> {
  try {
    return { ok: true, data: await run() };
  } catch (error) {
    if (!quiet)
      console.error("[metrics] unavailable:", error instanceof Error ? error.name : "unknown");
    return unavailable;
  }
}
