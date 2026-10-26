/** What staff read when a Vercel number cannot be loaded. No secrets, no URLs, no response text. */
export const vercelErrors = {
  /** The "can't be loaded" text for any case not listed below. */
  other: "These numbers can't be loaded right now. Please try again in a few minutes.",
  denied: "Vercel refused access. Check the token and its team scope, and VERCEL_TEAM_ID.",
  notFound: "Project not found. Check VERCEL_PROJECT_ID and VERCEL_TEAM_ID.",
  plan: "Not available on this Vercel plan.",
  rateLimit: "Vercel rate limit, try again shortly.",
  /** Added to a 403 or 404 when VERCEL_TEAM_ID is empty: a team's project needs it. */
  teamHint: "VERCEL_TEAM_ID is not set; a project owned by a team needs it.",
  notConnected: "Website visitor numbers aren't connected yet.",
} as const;
