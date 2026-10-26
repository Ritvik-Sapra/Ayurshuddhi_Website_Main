/**
 * Pages that work without a session (each one is its own gate). Everything else needs one.
 * Pure (no env, no server-only) so tests can import it.
 */
export function isPublicPath(pathname: string): boolean {
  return (
    pathname === "/login" ||
    pathname === "/mfa" ||
    pathname === "/robots.txt" ||
    pathname.startsWith("/auth/")
  );
}
