import { DEFAULT_NEXT_PATH, safeNextPath } from "@ayurshuddhi/shared/safeNextPath";

/** Pure (no env, no server-only) so tests can import it. */

/** Paths a `next` must never point at: the pages that send people on to `next` themselves (a loop). */
const AUTH_PATHS = /^\/(?:login|mfa|auth)(?:[/?#]|$)/;

/**
 * A `next` path for the admin panel: a safe same-origin relative path, or "/" (the overview) when
 * it is missing, unsafe, or one of the sign-in pages (/login, /mfa, /auth/...), which would bounce
 * straight back to `next`. The shared helper falls back to the website's /profile, which does not
 * exist here.
 */
export function safeAdminNext(next: unknown): string {
  const path = safeNextPath(next);
  if (path === DEFAULT_NEXT_PATH && next !== DEFAULT_NEXT_PATH) return "/";
  return AUTH_PATHS.test(path) ? "/" : path;
}
