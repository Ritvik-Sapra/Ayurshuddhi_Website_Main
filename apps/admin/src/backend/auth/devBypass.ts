import "server-only";
import { cookies, headers } from "next/headers";
import { devBypassEnabled } from "@/backend/env";

/**
 * Developer bypass: a dummy admin account for looking at the panel locally without Supabase
 * sign-in. It exists only when ALL of these hold: NODE_ENV is "development", ADMIN_DEV_BYPASS is
 * "1" (both in env.ts) and the request's host is localhost or 127.0.0.1 (below). Nothing here
 * runs, and the dummy credentials are not accepted, in any other situation.
 */
export const DEV_LOGIN = { email: "dev-admin@localhost.test", password: "dev-admin-preview" };
export const DEV_ADMIN = { id: "dev-admin", email: DEV_LOGIN.email, firstName: "Dev" };

const COOKIE = "admin_dev_session";
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1"]);

/** True only for a request that reached the dev server through localhost or 127.0.0.1. */
export async function devBypassActive(): Promise<boolean> {
  if (!devBypassEnabled) return false;
  const host = (await headers()).get("host")?.split(":")[0]?.toLowerCase() ?? "";
  return LOCAL_HOSTS.has(host);
}

/** True when the dummy developer login was used and the bypass is still allowed. */
export async function hasDevSession(): Promise<boolean> {
  return (await devBypassActive()) && (await cookies()).get(COOKIE)?.value === "1";
}

/** Starts the dummy session when the bypass is active and the credentials match. */
export async function startDevSession(credentials: {
  email: string;
  password: string;
}): Promise<boolean> {
  const matches =
    credentials.email.toLowerCase() === DEV_LOGIN.email &&
    credentials.password === DEV_LOGIN.password;
  if (!matches || !(await devBypassActive())) return false;
  (await cookies()).set(COOKIE, "1", { httpOnly: true, sameSite: "strict", path: "/" });
  return true;
}

export async function endDevSession(): Promise<void> {
  (await cookies()).delete(COOKIE);
}
