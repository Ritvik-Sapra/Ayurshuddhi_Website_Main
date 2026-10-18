import { z } from "zod";

/**
 * The only place outside src/backend/env.ts that reads process.env: configuration that is safe
 * in the browser, for code that cannot import the backend.
 *
 * Client-safe public configuration. Each NEXT_PUBLIC_ key must be referenced literally so Next
 * can inline it into the browser bundle. The anon key may be a Supabase publishable key
 * (sb_publishable_...); it is safe to expose and is treated the same.
 */
const publicEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
});

export const publicEnv = publicEnvSchema.parse({
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL || undefined,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || undefined,
});

/**
 * Development only: delay (ms) added to the content getters so loading skeletons can be previewed
 * (see .env.example). Always 0 in production builds and in the browser.
 */
export const skeletonDemoDelayMs =
  process.env.NODE_ENV === "development"
    ? Math.max(0, Number(process.env.SKELETON_DEMO_DELAY_MS) || 0)
    : 0;
