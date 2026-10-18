/** Where a sign-in lands when no safe `next` path was given. */
export const DEFAULT_NEXT_PATH = "/profile";

/** Where a password-reset email lands (via /auth/callback). */
export const RESET_PASSWORD_PATH = "/reset-password";

/**
 * Accepts only a same-site relative path: one leading "/", never "//" (protocol-relative),
 * no backslashes, and no whitespace or control characters (browsers strip tabs and newlines
 * from URLs, so "/\t/evil.com" would otherwise become "//evil.com").
 */
export function safeNextPath(next: string | null | undefined): string {
  if (!next || !/^\/(?![/\\])[^\\\u0000- \u007f]*$/.test(next)) return DEFAULT_NEXT_PATH;
  return next;
}
