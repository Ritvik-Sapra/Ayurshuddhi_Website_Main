import "server-only";

/** Server-only secret, read lazily so a build without it still succeeds. */
export function getRevalidateSecret(): string | null {
  return process.env.SANITY_REVALIDATE_SECRET || null;
}
