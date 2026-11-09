import "server-only";
import { z } from "zod";
import { supabasePublicKey } from "@ayurshuddhi/shared/schemas/supabasePublicKey";
import { parseMfaRequired } from "@/backend/auth/mfaFlag";

/**
 * The only file that reads process.env. The first five keys are required: parsing happens when the
 * module is first imported, so `next build` fails when one is missing.
 */
const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: supabasePublicKey,
  /** Cloudflare Turnstile site key (public by design): the bot check on the sign-in form. */
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: z.string().min(1),
  /** Cloudflare Turnstile secret (server-only): the sign-in action verifies the token with Cloudflare. */
  TURNSTILE_SECRET_KEY: z.string().min(1),
  /**
   * True once CAPTCHA protection is switched on in the Supabase dashboard (Auth > Attack
   * Protection). Supabase then checks the token itself, so this server must not use it up first.
   */
  SUPABASE_CAPTCHA: z.boolean(),
  // Website visitor numbers (Vercel Web Analytics). Optional on purpose: without them the
  // Analytics tab shows a "not connected" notice and everything else keeps working.
  VERCEL_API_TOKEN: z.string().min(1).optional(),
  VERCEL_PROJECT_ID: z.string().min(1).optional(),
  VERCEL_TEAM_ID: z.string().min(1).optional(),
  /** Test-only: where the Vercel API calls go instead of https://api.vercel.com. Leave unset. */
  VERCEL_API_BASE_URL: z.url().optional(),
  // Two-factor sign-in (Supabase TOTP, aal2). Unset or any value but exactly "0" means required;
  // read it through isMfaRequired(). Server-only on purpose: never NEXT_PUBLIC_.
  ADMIN_MFA_REQUIRED: z.string().optional(),
  // Database connections per server instance (1 to 10, default 4). Anything unreadable gives 4.
  DB_POOL_MAX: z.string().optional(),
  // This app's own public origin, for the Google sign-in redirect. Falls back to the project's
  // production URL that Vercel sets, and to localhost in development (see adminUrl).
  ADMIN_URL: z.url().optional(),
  VERCEL_PROJECT_PRODUCTION_URL: z.string().min(1).optional(),
});

const parsed = envSchema.safeParse({
  DATABASE_URL: process.env.DATABASE_URL || undefined,
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL || undefined,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || undefined,
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || undefined,
  TURNSTILE_SECRET_KEY: process.env.TURNSTILE_SECRET_KEY || undefined,
  SUPABASE_CAPTCHA: process.env.SUPABASE_CAPTCHA === "1",
  VERCEL_API_TOKEN: process.env.VERCEL_API_TOKEN || undefined,
  VERCEL_PROJECT_ID: process.env.VERCEL_PROJECT_ID || undefined,
  VERCEL_TEAM_ID: process.env.VERCEL_TEAM_ID || undefined,
  VERCEL_API_BASE_URL: process.env.VERCEL_API_BASE_URL || undefined,
  // Kept as typed (no `|| undefined`): only the exact string "0" matters.
  ADMIN_MFA_REQUIRED: process.env.ADMIN_MFA_REQUIRED,
  DB_POOL_MAX: process.env.DB_POOL_MAX,
  ADMIN_URL: process.env.ADMIN_URL || undefined,
  VERCEL_PROJECT_PRODUCTION_URL: process.env.VERCEL_PROJECT_PRODUCTION_URL || undefined,
});

if (!parsed.success) {
  const keys = [...new Set(parsed.error.issues.map((issue) => issue.path.join(".")))];
  throw new Error(
    `Missing or invalid environment variables: ${keys.join(", ")}. ` +
      "Copy apps/admin/.env.example to apps/admin/.env.local and fill them in, then restart.",
  );
}

export const env = parsed.data;

/**
 * This app's own origin, from configuration only (never from a request header, which the caller
 * can forge): ADMIN_URL, else the Vercel project's production URL, else localhost in development.
 */
export function adminUrl(): string {
  if (env.ADMIN_URL) return env.ADMIN_URL.replace(/\/$/, "");
  if (env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${env.VERCEL_PROJECT_PRODUCTION_URL}`;
  if (process.env.NODE_ENV !== "production") return "http://127.0.0.1:3001";
  throw new Error("ADMIN_URL is not set. Set it to this app's public origin.");
}

/** True unless ADMIN_MFA_REQUIRED is exactly "0": whether admin sessions need an authenticator code. */
export function isMfaRequired(): boolean {
  return parseMfaRequired(env.ADMIN_MFA_REQUIRED);
}

/** DB_POOL_MAX as a whole number between 1 and 10; 4 when unset, empty or not a number. */
export const dbPoolMax = (() => {
  const value = Number.parseInt(env.DB_POOL_MAX ?? "", 10);
  return Number.isFinite(value) ? Math.min(10, Math.max(1, value)) : 4;
})();

export const authCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
};
