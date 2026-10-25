import "server-only";
import { headers } from "next/headers";

/** The caller's IP for rate limiting (never stored). */
export async function requestIp(): Promise<string> {
  const headerList = await headers();
  return headerList.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
}
