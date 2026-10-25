import "server-only";
import { DEFAULT_NEXT_PATH, safeNextPath } from "@ayurshuddhi/shared/safeNextPath";
import { MFA_PATH } from "@/backend/auth/requireAdmin";

/**
 * A `next` path for the admin panel: a safe same-site path, or "/" (the overview) when it is
 * missing, unsafe or the /mfa page itself. The shared helper falls back to the website's
 * /profile, which does not exist here.
 */
export function safeAdminNext(next: unknown): string {
  const path = safeNextPath(next);
  if (path === DEFAULT_NEXT_PATH && next !== DEFAULT_NEXT_PATH) return "/";
  return path === MFA_PATH || path.startsWith(`${MFA_PATH}?`) ? "/" : path;
}
