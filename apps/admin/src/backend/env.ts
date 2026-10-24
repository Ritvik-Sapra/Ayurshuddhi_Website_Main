import "server-only";
import { z } from "zod";

/**
 * The only file that reads process.env. The first four keys are required: parsing happens when the
 * module is first imported, so `next build` fails when one is missing.
 */
const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
  /** Cloudflare Turnstile site key (public by design): the bot check on the sign-in form. */
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: z.string().min(1),
  // Website visitor numbers (Vercel Web Analytics). Optional on purpose: without them the
  // Analytics tab shows a "not connected" notice and everything else keeps working.
  VERCEL_API_TOKEN: z.string().min(1).optional(),
  VERCEL_PROJECT_ID: z.string().min(1).optional(),
  VERCEL_TEAM_ID: z.string().min(1).optional(),
});

const parsed = envSchema.safeParse({
  DATABASE_URL: process.env.DATABASE_URL || undefined,
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL || undefined,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || undefined,
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || undefined,
  VERCEL_API_TOKEN: process.env.VERCEL_API_TOKEN || undefined,
  VERCEL_PROJECT_ID: process.env.VERCEL_PROJECT_ID || undefined,
  VERCEL_TEAM_ID: process.env.VERCEL_TEAM_ID || undefined,
});

if (!parsed.success) {
  const keys = [...new Set(parsed.error.issues.map((issue) => issue.path.join(".")))];
  throw new Error(
    `Missing or invalid environment variables: ${keys.join(", ")}. ` +
      "Copy apps/admin/.env.example to apps/admin/.env.local and fill them in, then restart.",
  );
}

export const env = parsed.data;
