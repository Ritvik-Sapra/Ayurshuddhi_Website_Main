import "server-only";
import { z } from "zod";
import { supabasePublicKey } from "@ayurshuddhi/shared/schemas/supabasePublicKey";

/**
 * The only file that reads process.env. DATABASE_URL, RESEND_API_KEY (the welcome email), CONTACT_TO_EMAIL (where booking and contact
 * alerts go),
 * TURNSTILE_SECRET_KEY (the bot check: forms fail closed without it) and the
 * NEXT_PUBLIC_SUPABASE_* pair are required (the catalog and contact endpoints read and write the
 * live database); every other key is optional and its service falls back to logging until the key
 * is added.
 */
const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  RESEND_API_KEY: z.string().min(1),
  CONTACT_TO_EMAIL: z.email(),
  CONTACT_FROM_EMAIL: z.string().min(3).optional(),
  TURNSTILE_SECRET_KEY: z.string().min(1),
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: supabasePublicKey,
  /** Set by Vercel on its deployments; "production" only on the production one. */
  VERCEL_ENV: z.enum(["production", "preview", "development"]).optional(),
  /** True only on Vercel (it sets VERCEL=1), where the /_vercel/* analytics scripts exist. */
  ON_VERCEL: z.boolean(),
  /**
   * True once CAPTCHA protection is switched on in the Supabase dashboard (Auth > Attack
   * Protection, Cloudflare Turnstile). Supabase then checks the token the auth forms send as
   * `captchaToken`, so this server must not check (and use up) the same token first.
   */
  SUPABASE_CAPTCHA: z.boolean(),
});

export const env = envSchema.parse({
  DATABASE_URL: process.env.DATABASE_URL || undefined,
  RESEND_API_KEY: process.env.RESEND_API_KEY || undefined,
  CONTACT_TO_EMAIL: process.env.CONTACT_TO_EMAIL || undefined,
  CONTACT_FROM_EMAIL: process.env.CONTACT_FROM_EMAIL || undefined,
  TURNSTILE_SECRET_KEY: process.env.TURNSTILE_SECRET_KEY || undefined,
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL || undefined,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || undefined,
  VERCEL_ENV: process.env.VERCEL_ENV || undefined,
  ON_VERCEL: process.env.VERCEL === "1",
  SUPABASE_CAPTCHA: process.env.SUPABASE_CAPTCHA === "1",
});

export const authCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
};
