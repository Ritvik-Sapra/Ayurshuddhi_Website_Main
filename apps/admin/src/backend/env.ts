import "server-only";
import { z } from "zod";

/**
 * The only file that reads process.env. All three keys are required: parsing happens when the
 * module is first imported, so `next build` fails when one is missing.
 */
const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
});

const parsed = envSchema.safeParse({
  DATABASE_URL: process.env.DATABASE_URL || undefined,
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL || undefined,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || undefined,
});

if (!parsed.success) {
  const keys = [...new Set(parsed.error.issues.map((issue) => issue.path.join(".")))];
  throw new Error(
    `Missing or invalid environment variables: ${keys.join(", ")}. ` +
      "Copy apps/admin/.env.example to apps/admin/.env.local and fill them in, then restart.",
  );
}

export const env = parsed.data;

const bypassFlag = process.env.ADMIN_DEV_BYPASS || "";

// A production build or server with the flag set is a mistake that must stop the deploy.
if (bypassFlag && process.env.NODE_ENV === "production") {
  throw new Error(
    "ADMIN_DEV_BYPASS is set in a production build or server. Remove it: the developer bypass " +
      "must never run in production.",
  );
}

/**
 * First of three gates for the developer bypass: `next dev` (NODE_ENV "development") and
 * ADMIN_DEV_BYPASS=1. The third, a localhost request host, is checked per request in
 * auth/devBypass.ts. Anywhere else the bypass is unreachable.
 */
export const devBypassEnabled = process.env.NODE_ENV === "development" && bypassFlag === "1";

if (devBypassEnabled) {
  console.warn(
    "[admin] ADMIN_DEV_BYPASS is on: the dummy developer login is accepted on localhost.",
  );
}
