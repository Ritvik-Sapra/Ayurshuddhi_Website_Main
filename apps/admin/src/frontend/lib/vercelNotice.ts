import { vercelErrors } from "../content/vercelErrors";

/** What a section needs to know about its Vercel call. `status` is the HTTP status, or null for other failures. */
export type VercelOutcome = { ok: true } | { ok: false; status: number | null };

/**
 * The notice to show in place of a Vercel-backed section, or null when it loaded. Not connected
 * (no token or project id) wins; then the status picks the message, and a 403 or 404 without a
 * VERCEL_TEAM_ID adds the hint about it.
 */
export function vercelNotice({
  configured,
  teamIdSet,
  outcome,
}: {
  configured: boolean;
  teamIdSet: boolean;
  outcome: VercelOutcome;
}): string | null {
  if (!configured) return vercelErrors.notConnected;
  if (outcome.ok) return null;
  const { status } = outcome;
  if (status === 401 || status === 403 || status === 404) {
    const base = status === 404 ? vercelErrors.notFound : vercelErrors.denied;
    return !teamIdSet && status !== 401 ? `${base} ${vercelErrors.teamHint}` : base;
  }
  if (status === 402) return vercelErrors.plan;
  if (status === 429) return vercelErrors.rateLimit;
  return vercelErrors.other;
}
