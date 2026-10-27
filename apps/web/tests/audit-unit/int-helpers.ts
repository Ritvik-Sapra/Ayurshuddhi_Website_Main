// Shared helpers for the `int` (integration) security-audit specs: tests/e2e/audit-int-*.spec.ts.
// Local stack only: web :3100, admin :3200, mock Supabase :54329, test Postgres :54330.
import { randomUUID } from "node:crypto";
import { closeSync, existsSync, openSync, readFileSync, readSync, statSync } from "node:fs";
import { join } from "node:path";
import postgres from "postgres";
import { fakeAccessToken } from "../e2e/support/ids.mjs";

const SCRATCH =
  process.env.AUDIT_SCRATCH ??
  "/private/tmp/claude-502/-Users-Naman-Desktop-Ayurshuddhi-Website-Main/6c48b52b-f816-43c0-b4bf-e82c816741d3/scratchpad";

export const WEB = "http://localhost:3100";
export const ADMIN = "http://127.0.0.1:3200";
export const LOG_WEB = join(SCRATCH, "log-web.txt");
export const LOG_ADMIN = join(SCRATCH, "log-admin.txt");

export type SeedUser = { role: string; email: string; id: string; phone: string };
type Seed = {
  testers: {
    int: {
      users: Record<
        "unconfirmed" | "incomplete" | "noconsent" | "memberA" | "memberB" | "admin" | "spare1" | "spare2",
        SeedUser
      >;
      service: { slug: string; serviceId: string; practitionerId: string; durationMinutes: number };
      bookings: Record<"memberB" | "legacyGuest" | "hostileStrings", { id: string; reference: string }>;
      legacyBookingRequest: { id: string; reference: string };
    };
  };
};
export const SEED = (JSON.parse(readFileSync(join(SCRATCH, "seed.json"), "utf8")) as Seed).testers.int;
export const U = SEED.users;
export const SVC = SEED.service;

export const sql = postgres("postgres://postgres:postgres@127.0.0.1:54330/postgres", {
  max: 2,
  onnotice: () => {},
});

/** The audit specs need the users and bookings seed.mjs puts in the test database; a plain e2e run has none. */
export const isSeeded = async () => (await sql`select 1 from profiles where id = ${U.memberA.id}`).length > 0;

/** Client IPs for the app's per-IP limits: my prefix (10.92.) only. */
let ipCounter = Math.floor(Math.random() * 60000);
export const freshIp = () => {
  ipCounter = (ipCounter + 1) % 65000;
  return `10.92.${Math.floor(ipCounter / 250)}.${(ipCounter % 250) + 1}`;
};

export type Who = {
  id: string;
  email: string;
  confirmed?: boolean;
  /** What the cookie's (untrusted) session.user claims; the server must ignore it. */
  claimedUserId?: string;
  /** Replace the access token, e.g. one the mock rejects. */
  token?: string;
  expiresAt?: number;
  /** Authenticator assurance level the token carries; the admin app needs aal2. */
  aal?: "aal1" | "aal2";
};

/** A signed-in browser: a minted session (Who) or a raw Cookie header (e.g. from a real /auth/confirm). */
export type Auth = Who | { raw: string } | null;
export function cookieFor(who: Auth): string {
  if (!who) return "";
  if ("raw" in who) return who.raw;
  const token =
    who.token ??
    fakeAccessToken({ id: who.id, email: who.email, fullName: "Audit Member", emailConfirmed: who.confirmed !== false, aal: who.aal });
  const session = {
    access_token: token,
    token_type: "bearer",
    expires_in: 3600,
    expires_at: who.expiresAt ?? Math.floor(Date.now() / 1000) + 3600,
    refresh_token: "e2e-refresh-token",
    user: {
      id: who.claimedUserId ?? who.id,
      aud: "authenticated",
      email: who.email,
      user_metadata: {},
      app_metadata: { provider: "email" },
      created_at: "2026-01-01T00:00:00Z",
    },
  };
  return `sb-localhost-auth-token=base64-${Buffer.from(JSON.stringify(session)).toString("base64url")}`;
}

export const whoOf = (u: SeedUser, extra: Partial<Who> = {}): Who => ({ id: u.id, email: u.email, ...extra });

/** The `{ok,...}` result object a Server Action streamed back, or null (e.g. it redirected). */
export function actionResult(body: string): { ok?: boolean; message?: string; code?: string; [k: string]: unknown } | null {
  for (const line of body.split("\n")) {
    const m = /^\d+:(\{.*"ok".*\})$/.exec(line);
    if (m) return JSON.parse(m[1]);
  }
  return null;
}

export type Reply = { status: number; location: string | null; body: string; headers: Headers };

export async function req(
  base: string,
  path: string,
  { who = null as Auth, method = "GET", json, headers = {}, body }: {
    who?: Auth;
    method?: string;
    json?: unknown;
    headers?: Record<string, string>;
    body?: string;
  } = {},
): Promise<Reply> {
  const h: Record<string, string> = { "x-forwarded-for": freshIp(), ...headers };
  if (who) h.cookie = cookieFor(who);
  if (json !== undefined) h["content-type"] = "application/json";
  const res = await fetch(base + path, {
    method,
    headers: h,
    body: json !== undefined ? JSON.stringify(json) : body,
    redirect: "manual",
  });
  const text = await res.text();
  const loc = res.headers.get("location");
  return {
    status: res.status,
    location: loc ? loc.replace(/^https?:\/\/[^/]+/, "") : null,
    body: text,
    headers: res.headers,
  };
}

/** "200" or "307 -> /login" for compact matrix comparisons. */
export const cell = (r: Reply) => (r.location ? `${r.status} -> ${r.location}` : String(r.status));

const manifestWeb = JSON.parse(
  readFileSync(join(process.env.AUDIT_WEB_DIR ?? "/Users/Naman/Desktop/Ayurshuddhi_Website_Main/apps/web", ".next/server/server-reference-manifest.json"), "utf8"),
);

function idByName(manifest: { node: Record<string, { exportedName: string }> }, name: string) {
  const hit = Object.entries(manifest.node).find(([, v]) => v.exportedName === name);
  if (!hit) throw new Error(`server action ${name} not in manifest`);
  return hit[0];
}
export const webActionId = (name: string) => idByName(manifestWeb as never, name);

/** Calls a web Server Action that takes plain JSON args (not a form), as the browser would. */
export async function callJsonAction(
  base: string,
  pagePath: string,
  actionId: string,
  args: unknown[],
  who: Auth,
  ip = freshIp(),
) {
  return req(base, pagePath, {
    who,
    method: "POST",
    headers: {
      "next-action": actionId,
      origin: base,
      accept: "text/x-component",
      "content-type": "text/plain;charset=UTF-8",
      "x-forwarded-for": ip,
    },
    body: JSON.stringify(args),
  });
}

/** Calls a (prevState, formData) Server Action: React's multipart encoding of [null, FormData]. */
export async function callFormAction(
  base: string,
  pagePath: string,
  actionId: string,
  fields: Record<string, string>,
  who: Auth,
  prefix = "_",
) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.set(`${prefix}1_${k}`, v);
  fd.set("0", JSON.stringify([null, "$K1"])); // root part last: React resolves $K1 from the parts before it
  const h: Record<string, string> = { "next-action": actionId, origin: base, accept: "text/x-component", "x-forwarded-for": freshIp() };
  if (who) h.cookie = cookieFor(who);
  const res = await fetch(base + pagePath, { method: "POST", headers: h, body: fd, redirect: "manual" });
  const body = await res.text();
  return { status: res.status, location: res.headers.get("location"), body } as Reply;
}

/** Log file reader: only what was appended after `mark()`. */
export function logMark(file: string) {
  return existsSync(file) ? statSync(file).size : 0;
}
export function logSince(file: string, offset: number): string {
  if (!existsSync(file)) return "";
  const size = statSync(file).size;
  if (size <= offset) return "";
  const buf = Buffer.alloc(size - offset);
  const fd = openSync(file, "r");
  readSync(fd, buf, 0, buf.length, offset);
  closeSync(fd);
  return buf.toString("utf8");
}

/** Things a response must never contain: stack frames, driver/SQL text, secrets. */
export const LEAKS: [string, RegExp][] = [
  ["stack frame", /\n\s+at\s+\S+\s+\(|\bat\s+(async\s+)?\S+\s+\(.*(\.js|\.ts|\.mjs):\d+:\d+\)/],
  ["node_modules path", /node_modules|\/Users\/|\.next\/server|webpack-internal/],
  ["driver error", /PostgresError|SQLSTATE|postgres\.js|ECONNREFUSED|invalid byte sequence|violates (check|unique|foreign key|exclusion)|duplicate key value|syntax error at or near|constraint "/i],
  ["sql text", /\b(select|insert\s+into|update|delete\s+from)\b[^"]{0,200}\b(from|values|set|where)\b/i],
  ["secret", /re_test_key|sb_publishable|postgres:\/\/|eyJ[A-Za-z0-9_-]{10,}\./],
];
export function leaks(body: string): string[] {
  return LEAKS.filter(([, re]) => re.test(body)).map(([name]) => name);
}

export const todayPlus = (days: number) => {
  const d = new Date(Date.now() + days * 86400000 + 5.5 * 3600000);
  return d.toISOString().slice(0, 10);
};

export async function slotsFor(date: string, base = WEB): Promise<{ starts_at: string; ends_at: string }[]> {
  const q = new URLSearchParams({ practitionerId: SVC.practitionerId, serviceId: SVC.serviceId, date });
  const r = await req(base, `/api/availability?${q}`);
  if (r.status !== 200) throw new Error(`availability ${r.status}`);
  return JSON.parse(r.body).slots;
}

export const TURNSTILE_OK = "XXXX.DUMMY.TOKEN.XXXX";
export function bookBody(slot: { starts_at: string }, date: string, over: Record<string, unknown> = {}) {
  return {
    serviceSlug: SVC.slug,
    date,
    startsAt: slot.starts_at,
    consent: true,
    turnstileToken: TURNSTILE_OK,
    idempotencyKey: randomUUID(),
    ...over,
  };
}

import { TERMS_VERSION, PRIVACY_VERSION } from "@ayurshuddhi/shared/constants";

export type Fresh = Who & { phone: string | null; fullName: string | null };
const randomMobile = () => `+91${6 + Math.floor(Math.random() * 4)}${String(Math.floor(Math.random() * 1e9)).padStart(9, "0")}`;

/** A throwaway member of this run's own (random id, audit-int-*@audit.test), inserted straight into the test DB. */
export async function freshMember(
  o: {
    fullName?: string | null;
    phone?: string | null;
    consent?: "granted" | "withdrawn" | "none" | "outdated";
    role?: "patient" | "practitioner" | "admin";
    deletedAt?: boolean;
    noProfile?: boolean;
    confirmed?: boolean;
  } = {},
): Promise<Fresh> {
  const id = randomUUID();
  const email = `audit-int-${id.slice(0, 8)}@audit.test`;
  const fullName = o.fullName === undefined ? "Audit Fresh" : o.fullName;
  const phone = o.phone === undefined ? randomMobile() : o.phone;
  if (!o.noProfile) {
    await sql`insert into profiles (id, email, full_name, phone, role, deleted_at)
      values (${id}, ${email}, ${fullName}, ${phone}, ${o.role ?? "patient"}, ${o.deletedAt ? new Date() : null})`;
    const add = (action: string, v: string) =>
      sql`insert into consent_logs (user_id, action, terms_version, privacy_version, source) values (${id}, ${action}, ${v}, ${v}, 'signup')`;
    const c = o.consent ?? "granted";
    if (c === "granted") await add("granted", TERMS_VERSION);
    if (c === "withdrawn") { await add("granted", TERMS_VERSION); await add("withdrawn", TERMS_VERSION); }
    if (c === "outdated") await add("granted", "2000-01-01");
  }
  return { id, email, confirmed: o.confirmed, phone, fullName };
}
export { TERMS_VERSION, PRIVACY_VERSION };

/** Minimal cookie jar for a real browser-like flow (fetch, manual redirects). */
export class Jar {
  private c = new Map<string, string>();
  absorb(res: { headers: Headers }) {
    for (const line of res.headers.getSetCookie()) {
      const [pair] = line.split(";");
      const i = pair.indexOf("=");
      const name = pair.slice(0, i);
      const value = pair.slice(i + 1);
      if (/;\s*max-age=0/i.test(line) || value === "") this.c.delete(name);
      else this.c.set(name, value);
    }
  }
  get auth(): Auth {
    return this.c.size ? { raw: [...this.c].map(([k, v]) => `${k}=${v}`).join("; ") } : null;
  }
}
