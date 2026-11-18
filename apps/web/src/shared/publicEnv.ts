import { z } from "zod";

/**
 * The only place outside src/backend/env.ts that reads process.env: configuration that is safe
 * in the browser, for code that cannot import the backend. Next inlines the site key.
 */
const publicEnvSchema = z.object({
  /** Cloudflare Turnstile site key (public by design): the bot-check widget on the forms. */
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: z.string().min(1),
});

export const publicEnv = publicEnvSchema.parse({
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || undefined,
});

/** Host names that mean "this machine", never the public site. */
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "0.0.0.0"]);

/**
 * The public origin (e.g. https://www.example.com) behind every canonical link, Open Graph and
 * Twitter image, the sitemap, robots.txt and the JSON-LD. A production build stops here when it
 * is missing or local, so a deploy can never ship localhost URLs; development falls back to
 * http://localhost:3000.
 */
function resolveSiteUrl(value: string | undefined): string {
  const production = process.env.NODE_ENV === "production";
  if (!value) {
    if (production) {
      throw new Error(
        "NEXT_PUBLIC_SITE_URL is not set. Production builds need the public site origin, e.g. https://www.example.com.",
      );
    }
    return "http://localhost:3000";
  }
  const url = new URL(z.url({ protocol: /^https?$/ }).parse(value));
  if (production && LOCAL_HOSTS.has(url.hostname)) {
    throw new Error(
      `NEXT_PUBLIC_SITE_URL is ${value}. Production builds need the public site origin, not a local address.`,
    );
  }
  return url.origin;
}

export const siteUrl = resolveSiteUrl(process.env.NEXT_PUBLIC_SITE_URL || undefined);

const configuredBlogUrl = process.env.NEXT_PUBLIC_BLOG_URL;
export const blogUrl = configuredBlogUrl
  ? new URL(z.url({ protocol: /^https?$/ }).parse(configuredBlogUrl)).origin
  : process.env.NODE_ENV === "development"
    ? "http://localhost:3002"
    : undefined;

/**
 * Development only: delay (ms) added to the content getters so loading skeletons can be previewed
 * (see .env.example). Always 0 in production builds and in the browser.
 */
export const skeletonDemoDelayMs =
  process.env.NODE_ENV === "development"
    ? Math.max(0, Number(process.env.SKELETON_DEMO_DELAY_MS) || 0)
    : 0;
