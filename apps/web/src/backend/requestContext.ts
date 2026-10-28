import "server-only";
import { headers } from "next/headers";
import { env } from "@/backend/env";

/** What local development (next dev, the test servers) uses when a request names no client IP. */
const LOCAL_DEV_IP = "127.0.0.1";
/** On Vercel a request without the platform's IP headers is not expected; they all share one key. */
const UNKNOWN_IP = "unknown";

/**
 * The caller's IP, for rate limiting and the bot check (never stored: the limiter hashes it).
 *
 * The only sources are `x-real-ip`, then `x-vercel-forwarded-for`: Vercel sets both itself and
 * overwrites whatever the client sent. `x-forwarded-for` is never read: its leftmost value is
 * whatever the client wrote, so using it would let anyone pick their own rate-limit key. Outside
 * Vercel nothing is overwriting these headers (the test servers rely on that to give each test its
 * own IP), and a request with neither header falls back to a constant.
 */
export function clientIpFrom(headerList: Pick<Headers, "get">): string {
  const ip = headerList.get("x-real-ip")?.trim() || headerList.get("x-vercel-forwarded-for")?.trim();
  if (ip) return ip;
  return env.ON_VERCEL ? UNKNOWN_IP : LOCAL_DEV_IP;
}

/** `clientIpFrom` for Server Actions, which have no Request object. */
export async function requestIp(): Promise<string> {
  return clientIpFrom(await headers());
}
