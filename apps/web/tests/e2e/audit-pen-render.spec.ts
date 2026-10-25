import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import postgres from "postgres";
import { fakeAccessToken } from "./support/ids.mjs";

// Security audit (tester `pen`), check 6: stored hostile strings render inert. Local stack only
// (web :3100, admin :3200, mock Supabase :54329, test Postgres :54330); run with
//   cd apps/web && npx playwright test -c tests/audit-unit/e2e-stack.config.ts audit-pen-render
// Member-writable profile columns (full_name, phone, avatar_url) are written straight into the
// test DB, which is what a member can do through Supabase's REST API with the public anon key.
// Every non-local request is aborted (and /_next/image, which proxies R2), per the audit brief.

const SCRATCH =
  process.env.AUDIT_SCRATCH ??
  "/private/tmp/claude-502/-Users-Naman-Desktop-Ayurshuddhi-Website-Main/6c48b52b-f816-43c0-b4bf-e82c816741d3/scratchpad";
const SEED = JSON.parse(readFileSync(join(SCRATCH, "seed.json"), "utf8")).testers.pen;
const U = SEED.users as Record<string, { id: string; email: string; phone: string }>;
const WEB = "http://localhost:3100";
const ADMIN = "http://127.0.0.1:3200";
const sql = postgres("postgres://postgres:postgres@127.0.0.1:54330/postgres", {
  max: 2,
  onnotice: () => {},
});

const HOSTILE_NAME = `<img src=x onerror=alert(1)>"'<svg/onload=alert(2)>`;
const HOSTILE_PHONE = "javascript:a();;"; // 16 chars: what the bookings CHECK allows
const HOSTILE_AVATAR = `https://evil.test/a.png" onerror="alert(3)`;
const HOSTILE_NOTE =
  "</script><script>alert(4)</script> javascript:alert(5) data:text/html,<b>x</b>";

function cookie(user: { id: string; email: string }) {
  const session = {
    access_token: fakeAccessToken({ id: user.id, email: user.email, fullName: "Audit" }),
    token_type: "bearer",
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    refresh_token: "e2e-refresh-token",
    user: {
      id: user.id,
      aud: "authenticated",
      email: user.email,
      user_metadata: {},
      app_metadata: {},
    },
  };
  return {
    name: "sb-localhost-auth-token",
    value: `base64-${Buffer.from(JSON.stringify(session)).toString("base64url")}`,
  };
}

async function lockDown(context: BrowserContext) {
  await context.route(
    (u) =>
      !["localhost", "127.0.0.1", "challenges.cloudflare.com"].includes(u.hostname) ||
      u.pathname.startsWith("/_next/image"),
    (r) => r.abort(),
  );
}

async function asUser(context: BrowserContext, user: { id: string; email: string }) {
  const c = cookie(user);
  await context.addCookies([
    { ...c, url: WEB },
    { ...c, url: ADMIN },
  ]);
}

/** Opens `url`, then reports anything executable or any dangerous link the stored strings produced. */
async function inspect(page: Page, url: string) {
  const dialogs: string[] = [];
  page.on("dialog", async (d) => {
    dialogs.push(d.message());
    await d.dismiss();
  });
  const response = await page.goto(url, { waitUntil: "networkidle" });
  const dom = await page.evaluate(() => {
    const hrefs = [
      ...document.querySelectorAll(
        "a[href], area[href], form[action], iframe[src], object[data], embed[src]",
      ),
    ]
      .map(
        (e) =>
          e.getAttribute("href") ??
          e.getAttribute("action") ??
          e.getAttribute("src") ??
          e.getAttribute("data") ??
          "",
      )
      .filter((h) => /^\s*(javascript|data|vbscript):/i.test(h))
      // React's own placeholder for server-action forms (never runs unless JS is off): not stored data.
      .filter(
        (h) => !h.startsWith("javascript:throw new Error('A React form was unexpectedly submitted"),
      );
    const inline = [...document.querySelectorAll("*")].flatMap((e) =>
      [...e.attributes].filter((a) => /^on/i.test(a.name)).map((a) => `${e.tagName}.${a.name}`),
    );
    const scripts = [...document.querySelectorAll("script")]
      .map((s) => s.textContent ?? "")
      .filter((t) => /alert\(/.test(t) && !/__next_f/.test(t) && !/self\.__next/.test(t));
    const injected = document.querySelectorAll('img[src="x"], svg[onload], img[onerror]').length;
    return { hrefs, inline, scripts, injected, text: document.body.innerText };
  });
  await page.waitForTimeout(300);
  return { status: response?.status() ?? 0, dialogs, ...dom };
}

let hostileTodayId = "";
let spareBookingId = "";
let spareBookingDay = "";

test.describe.configure({ mode: "serial" });

test.beforeAll(async ({ request }) => {
  // spare1 plays "a member who wrote hostile strings into their own profile through Supabase REST".
  await sql`update profiles set full_name = ${HOSTILE_NAME}, phone = ${HOSTILE_PHONE}, avatar_url = ${HOSTILE_AVATAR}, marketing_opt_in = true where id = ${U.spare1.id}`;
  // They book through the real API, so name/phone are snapshotted into the booking exactly as in production.
  const svc = SEED.service;
  const day = new Date(Date.now() + 9 * 864e5).toISOString().slice(0, 10);
  const slots = await (
    await request.get(
      `${WEB}/api/availability?practitionerId=${svc.practitionerId}&serviceId=${svc.serviceId}&date=${day}`,
    )
  ).json();
  const res = await request.post(`${WEB}/api/book`, {
    headers: {
      cookie: `${cookie(U.spare1).name}=${cookie(U.spare1).value}`,
      "x-forwarded-for": "10.91.240.1",
    },
    data: {
      serviceSlug: svc.slug,
      date: day,
      startsAt: slots.slots[3].starts_at,
      consent: true,
      idempotencyKey: randomUUID(),
      turnstileToken: "XXXX.DUMMY.TOKEN.XXXX",
      notes: HOSTILE_NOTE,
    },
  });
  expect([201, 429]).toContain(res.status()); // 429 only if spare1 already holds two upcoming bookings
  const [row] =
    await sql`select id, to_char(starts_at at time zone 'Asia/Kolkata','YYYY-MM-DD') d from bookings where patient_id = ${U.spare1.id} and notes = ${HOSTILE_NOTE} order by created_at desc limit 1`;
  spareBookingId = row.id;
  spareBookingDay = row.d;
  // A hostile booking inside today's clinic day (the print day sheet only lists today's visits).
  const [today] = await sql`
    insert into bookings (patient_id, practitioner_id, service_id, starts_at, ends_at, consultation_type, status, payment_mode, price_paise, notes, patient_name, patient_phone, patient_email, consent_at)
    values (${U.spare2.id}, ${svc.practitionerId}, ${svc.serviceId}, (date_trunc('day', now() at time zone 'Asia/Kolkata') + interval '12 hours') at time zone 'Asia/Kolkata', (date_trunc('day', now() at time zone 'Asia/Kolkata') + interval '12 hours 30 minutes') at time zone 'Asia/Kolkata', 'in_person', 'confirmed', 'pay_at_clinic', 0,
            ${HOSTILE_NOTE}, ${HOSTILE_NAME}, ${HOSTILE_PHONE}, '"><svg onload=alert(7)>@x.test', now())
    returning id`;
  hostileTodayId = today.id;
});

test.afterAll(async () => {
  // Leave the throwaway rows tidy: cancel the booking the test made and restore spare1's profile.
  await sql`update bookings set status = 'cancelled' where id in ${sql([spareBookingId, hostileTodayId])}`;
  await sql`update profiles set full_name = 'Audit pen spare1', phone = ${U.spare1.phone}, avatar_url = null where id = ${U.spare1.id}`;
  await sql.end();
});

function expectInert(r: Awaited<ReturnType<typeof inspect>>, label: string) {
  expect(r.status, label).toBe(200);
  expect(r.dialogs, `${label}: dialogs`).toEqual([]);
  expect(r.hrefs, `${label}: javascript:/data: links`).toEqual([]);
  expect(r.inline, `${label}: inline handlers`).toEqual([]);
  expect(r.scripts, `${label}: script with payload`).toEqual([]);
  expect(r.injected, `${label}: injected elements`).toBe(0);
}

test("web /admin renders the hostile booking strings as text", async ({ context, page }) => {
  await lockDown(context);
  await asUser(context, U.admin);
  for (const url of [
    `${WEB}/admin?date=2026-11-15`,
    `${WEB}/admin?date=${spareBookingDay}`,
    `${WEB}/admin`,
  ]) {
    const r = await inspect(page, url);
    expectInert(r, url);
  }
  const r = await inspect(page, `${WEB}/admin?date=2026-11-15`);
  expect(r.text).toContain("onerror=alert(1)"); // visible as literal text, not parsed
});

test("admin app pages render the hostile strings as text", async ({ context, page }) => {
  await lockDown(context);
  await asUser(context, U.admin);
  const urls = [
    `${ADMIN}/`,
    `${ADMIN}/bookings?when=all`,
    `${ADMIN}/bookings?when=all&q=${encodeURIComponent("<script>alert(9)</script>")}`,
    `${ADMIN}/bookings/${SEED.bookings.hostileStrings.id}`,
    `${ADMIN}/bookings/${spareBookingId}`,
    `${ADMIN}/bookings/${hostileTodayId}`,
    `${ADMIN}/messages`,
    `${ADMIN}/messages/${SEED.contactMessageId}`,
    `${ADMIN}/messages?q=${encodeURIComponent("<img src=x onerror=alert(8)>")}`,
    `${ADMIN}/bookings/today/print`,
  ];
  for (const url of urls) expectInert(await inspect(page, url), url);
  const detail = await inspect(page, `${ADMIN}/bookings/${SEED.bookings.hostileStrings.id}`);
  expect(detail.text).toContain("onerror=alert(1)");
  const sheet = await inspect(page, `${ADMIN}/bookings/today/print`);
  expect(sheet.text).toContain("javascript:a()");
});

test("member pages show the member's own hostile profile values as text", async ({
  context,
  page,
}) => {
  await lockDown(context);
  await asUser(context, U.spare1);
  for (const url of [`${WEB}/profile`, `${WEB}/book`, `${WEB}/contact`])
    expectInert(await inspect(page, url), url);
  const me = await context.request.get(`${WEB}/api/me`);
  expect(me.headers()["content-type"]).toContain("application/json");
  expect(me.headers()["x-content-type-options"]).toBe("nosniff");
  expect((await me.json()).fullName).toBe(HOSTILE_NAME);
});

test("JSON-LD is built from static content only and escapes '<'", async ({ page, context }) => {
  await lockDown(context);
  for (const url of [`${WEB}/`, `${WEB}/blogs`, `${WEB}/about`]) {
    await page.goto(url);
    const blocks = await page.$$eval('script[type="application/ld+json"]', (els) =>
      els.map((e) => e.textContent ?? ""),
    );
    for (const b of blocks) {
      expect(b).not.toContain("<");
      expect(() => JSON.parse(b)).not.toThrow();
      expect(b).not.toMatch(/javascript:|data:text/i);
    }
  }
});
