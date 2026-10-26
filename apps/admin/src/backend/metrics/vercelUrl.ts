/** The two Vercel Web Analytics endpoints this app reads. */
export type VercelKind = "count" | "aggregate";

export const BASE = "https://api.vercel.com/v1/query/web-analytics/visits";

/**
 * The request URL for one call: `projectId` always, `teamId` only when set (Vercel wants it for a
 * team's project and refuses it for a personal one), then the call's own parameters in order. A
 * repeated name (`by`) is sent as repeated keys: the Vercel reference types `by` as an array but
 * shows no multi-value example, so this is the standard encoding, not something the docs spell out.
 * Pure (no env, no secrets), so tests can assert the exact URL.
 */
export function vercelUrl(
  kind: VercelKind,
  params: [string, string][],
  ids: { projectId: string; teamId?: string },
  base: string = BASE,
): URL {
  const url = new URL(`${base}/${kind}`);
  url.searchParams.set("projectId", ids.projectId);
  if (ids.teamId) url.searchParams.set("teamId", ids.teamId);
  for (const [key, value] of params) url.searchParams.append(key, value);
  return url;
}
