import "server-only";
import { headers } from "next/headers";

/**
 * This site's origin for the current request, for links sent by email (sign-up confirmation,
 * password reset). Browsers send Origin with every Server Action; the forwarded host is the
 * fallback behind a proxy.
 */
export async function requestOrigin(): Promise<string> {
  const headerList = await headers();
  const origin = headerList.get("origin");
  if (origin) return origin;
  const host = headerList.get("x-forwarded-host") ?? headerList.get("host") ?? "localhost:3000";
  const protocol =
    headerList.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${protocol}://${host}`;
}

/** The caller's IP for rate limiting (never stored). */
export async function requestIp(): Promise<string> {
  const headerList = await headers();
  return headerList.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
}
