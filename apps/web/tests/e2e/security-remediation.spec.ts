import { randomUUID } from "node:crypto";
import { addDays, clinicToday } from "@ayurshuddhi/shared/dates";
import { supabasePublicKey } from "@ayurshuddhi/shared/schemas/supabasePublicKey";
import { expect, test } from "./support/browser";
import { confirmEmailLink } from "./support/confirm";
import {
  bookingRows,
  notificationRows,
  profileRow,
  seedBookableService,
  seedMember,
} from "./support/db";
import { emailsTo } from "./support/emails";
import { newTestUser, signIn } from "./support/session";
import { TURNSTILE_TOKEN } from "./support/turnstile";
import { actionResult, callJsonAction, req, sql, webActionId } from "../audit-unit/int-helpers";

const link = (user: { id: string; email: string }, type = "recovery") =>
  `/auth/confirm?${new URLSearchParams({ token_hash: `valid:${user.id}:${user.email}`, type })}`;
const date = () => addDays(clinicToday(), 3);
const start = (day: string) => `${day}T03:30:00Z`;
const bodyFor = (serviceSlug: string, day: string) => ({
  serviceSlug,
  date: day,
  startsAt: start(day),
  consent: true,
  idempotencyKey: randomUUID(),
  turnstileToken: TURNSTILE_TOKEN,
});
const availability = (service: { practitionerId: string; serviceId: string }, day?: string) =>
  `/api/availability${day ? "" : "/days"}?${new URLSearchParams({
    practitionerId: service.practitionerId,
    serviceId: service.serviceId,
    ...(day ? { date: day } : {}),
  })}`;

test("AUTH-01 opening or posting another member's link cannot replace the current session", async ({
  page,
  context,
  baseURL,
}) => {
  const current = newTestUser();
  const other = newTestUser();
  await seedMember(current);
  await seedMember(other);
  await signIn(context, baseURL!, current);
  await page.goto(link(other));
  await expect(page.getByRole("heading", { name: "Confirm your link" })).toBeVisible();
  const ownEmail = async () => (await (await context.request.get("/api/me")).json()).email;
  expect(await ownEmail()).toBe(current.email);
  const crossOrigin = await context.request.post(link(other), {
    headers: { origin: "https://other.example.test" },
    maxRedirects: 0,
  });
  expect(crossOrigin.status()).toBe(403);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page).toHaveURL(/\/forgot-password\?error=expired$/);
  expect(await ownEmail()).toBe(current.email);
});

test("AUTH-02 an ordinary session cannot change a password via the page or action", async ({
  page,
  context,
  baseURL,
}) => {
  const user = newTestUser();
  await seedMember(user);
  await signIn(context, baseURL!, user);
  await page.goto("/reset-password");
  await expect(page).toHaveURL(/\/forgot-password\?error=expired$/);
  const password = "fixture-password-2";
  const response = await callJsonAction(
    baseURL!,
    "/reset-password",
    webActionId("resetPasswordAction"),
    [{ password, confirmPassword: password }],
    user,
  );
  expect(actionResult(response.body)).toMatchObject({ ok: false, code: "session_expired" });
});

test("AUTH-03 email confirmation issues a Secure HttpOnly session", async ({
  page,
  context,
  baseURL,
}) => {
  const user = newTestUser();
  await seedMember(user);
  await confirmEmailLink(page, link(user, "email"));
  await expect(page).toHaveURL(/\/profile$/);
  const cookies = (await context.cookies(baseURL)).filter(({ name }) =>
    name.includes("-auth-token"),
  );
  expect(cookies.length).toBeGreaterThan(0);
  expect(
    cookies.every(({ httpOnly, secure, sameSite }) => httpOnly && secure && sameSite === "Lax"),
  ).toBe(true);
  expect(await page.evaluate(() => document.cookie.includes("-auth-token"))).toBe(false);
});

test("AUTHZ-01 a soft-deleted member cannot read or change the profile", async ({ baseURL }) => {
  const user = newTestUser();
  await seedMember(user);
  const before = await profileRow(user.id);
  await sql`update profiles set deleted_at = now() where id = ${user.id}`;
  const me = await req(baseURL!, "/api/me", { who: user });
  expect(JSON.parse(me.body)).toEqual({ user: null });
  const reply = await req(baseURL!, "/profile", { who: user });
  expect(reply.location).toMatch(/^\/login/);
  await callJsonAction(
    baseURL!,
    "/profile",
    webActionId("updateProfileDetailsAction"),
    [{ fullName: "Unexpected change", phone: "+919876543210" }],
    user,
  );
  expect(await profileRow(user.id)).toEqual(before);
});

for (const path of ["/api/book", "/api/contact"]) {
  test(`API-01 and API-02 reject incorrect media types and oversized bodies on ${path}`, async ({
    request,
    baseURL,
  }) => {
    expect(
      (
        await request.post(path, {
          headers: { "content-type": "text/plain" },
          data: "{}",
        })
      ).status(),
    ).toBe(415);
    expect(
      (
        await request.post(path, {
          data: { ignored: "é".repeat(9000) },
        })
      ).status(),
    ).toBe(413);
    const chunks = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('{"ignored":"'));
        controller.enqueue(new TextEncoder().encode("é".repeat(9000)));
        controller.enqueue(new TextEncoder().encode('"}'));
        controller.close();
      },
    });
    const options = {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: chunks,
      duplex: "half",
    };
    expect((await fetch(baseURL! + path, options)).status).toBe(413);
  });
}

test("API-03 and API-04 reject ambiguous queries and do not expose unlinked slots", async ({
  request,
}) => {
  const a = await seedBookableService();
  const b = await seedBookableService();
  for (const day of [date(), undefined]) {
    const paired = availability(a, day);
    expect((await request.get(paired)).status()).toBe(200);
    expect((await request.get(`${paired}&serviceId=${a.serviceId}`)).status()).toBe(400);
    expect((await request.get(`${paired}&unused=1`)).status()).toBe(400);
    const unlinked = await request.get(
      availability({ practitionerId: a.practitionerId, serviceId: b.serviceId }, day),
    );
    expect(unlinked.status()).toBe(200);
    const result = await unlinked.json();
    if (day) expect(result.slots).toEqual([]);
    else expect(result.days.every((entry: { hasSlots: boolean }) => !entry.hasSlots)).toBe(true);
  }
});

test("BOOK-01 replay accepts the original inputs and rejects changed notes or service", async ({
  baseURL,
}) => {
  const who = newTestUser();
  await seedMember(who);
  const a = await seedBookableService();
  const b = await seedBookableService();
  const body = { ...bodyFor(a.slug, date()), notes: "Original notes" };
  const post = (change = {}) =>
    req(baseURL!, "/api/book", { who, method: "POST", json: { ...body, ...change } });
  const created = await post();
  expect(created.status).toBe(201);
  expect(await post()).toMatchObject({ status: 200, body: created.body });
  for (const change of [{ notes: "Other notes" }, { serviceSlug: b.slug }]) {
    const refused = await post(change);
    expect(refused.status).toBe(409);
    expect(JSON.parse(refused.body).code).toBe("DUPLICATE_SUBMISSION");
  }
  expect(await bookingRows(a.serviceId)).toHaveLength(1);
  expect(await bookingRows(b.serviceId)).toHaveLength(0);
});

test("BOOK-02 video-only services are not offered or accepted for in-person booking", async ({
  baseURL,
  request,
}) => {
  const who = newTestUser();
  await seedMember(who);
  const service = await seedBookableService();
  await sql`update services set consultation_types = '{online_video}' where id = ${service.serviceId}`;
  const day = date();
  expect(await (await request.get(availability(service, day))).json()).toEqual({ slots: [] });
  const response = await req(baseURL!, "/api/book", {
    who,
    method: "POST",
    json: bodyFor(service.slug, day),
  });
  expect(JSON.parse(response.body).code).toBe("service_unavailable");
  expect(await bookingRows(service.serviceId)).toHaveLength(0);
});

test("BOOK-03 a closure committed while booking waits prevents the insert", async ({ baseURL }) => {
  const who = newTestUser();
  await seedMember(who);
  const service = await seedBookableService();
  const day = date();
  const { pending } = await sql.begin(async (tx) => {
    const [{ pid }] = await tx<{ pid: number }[]>`select pg_backend_pid() as pid`;
    await tx`select pg_advisory_xact_lock(hashtextextended(${`book:user:${who.id}`}, 0))`;
    const pending = req(baseURL!, "/api/book", {
      who,
      method: "POST",
      json: bodyFor(service.slug, day),
    });
    await expect
      .poll(async () => {
        const [{ blocked }] = await sql<{ blocked: boolean }[]>`
        select exists (select 1 from pg_stat_activity where ${pid} = any(pg_blocking_pids(pid))) as blocked`;
        return blocked;
      })
      .toBe(true);
    await tx`insert into availability_exceptions (practitioner_id, starts_at, ends_at)
      values (${service.practitionerId}, ${start(day)}::timestamptz,
        ${start(day)}::timestamptz + interval '1 hour')`;
    return { pending };
  });
  expect((await pending).status).toBe(409);
  expect(await bookingRows(service.serviceId)).toHaveLength(0);
});

test("BOOK-04 an expired payment hold is released and its slot can be booked", async ({
  baseURL,
  request,
}) => {
  const who = newTestUser();
  await seedMember(who);
  const service = await seedBookableService();
  const day = date();
  const [{ id }] = await sql<{ id: string }[]>`insert into bookings (
    patient_id, practitioner_id, service_id, starts_at, ends_at, consultation_type,
    payment_mode, status, price_paise, hold_expires_at
  ) values (${who.id}, ${service.practitionerId}, ${service.serviceId}, ${start(day)}::timestamptz,
    ${start(day)}::timestamptz + interval '45 minutes', 'in_person', 'online',
    'pending_payment', 10000, now() - interval '1 minute') returning id`;
  const inventory = await (await request.get(availability(service, day))).json();
  expect(inventory.slots).toEqual(
    expect.arrayContaining([expect.objectContaining({ starts_at: start(day) })]),
  );
  const response = await req(baseURL!, "/api/book", {
    who,
    method: "POST",
    json: bodyFor(service.slug, day),
  });
  expect(response.status).toBe(201);
  const rows = await bookingRows(service.serviceId);
  expect(rows.find((row) => row.id === id)?.status).toBe("cancelled");
  expect(rows.filter((row) => row.status === "confirmed")).toHaveLength(1);
});

test("ABUSE-01 successful CAPTCHA responses for another hostname or action are refused", async ({
  request,
}) => {
  for (const turnstileToken of ["wrong-host", "wrong-action"]) {
    const response = await request.post("/api/book", {
      data: { ...bodyFor("fixture", date()), turnstileToken },
    });
    expect(response.status()).toBe(400);
    expect((await response.json()).code).toBe("turnstile_failed");
  }
});

test("ABUSE-04 overlapping email confirmations send and record one welcome", async ({
  baseURL,
}) => {
  const user = newTestUser();
  await seedMember(user);
  const headers = { origin: baseURL! };
  const { requests } = await sql.begin(async (tx) => {
    await tx`select id from profiles where id = ${user.id} for update`;
    const requests = Promise.all(
      ["signup", "email"].map((type) =>
        req(baseURL!, link(user, type), { headers, method: "POST" }),
      ),
    );
    await expect.poll(async () => (await emailsTo(user.email)).length).toBeGreaterThan(0);
    // The profile lock blocks only this member’s notification foreign-key check.
    expect((await requests).map(({ status }) => status)).toEqual([303, 303]);
    return { requests };
  });
  await requests;
  await expect
    .poll(async () => (await notificationRows(user.id)).map(({ status }) => status))
    .toEqual(["sent"]);
  expect(await emailsTo(user.email)).toHaveLength(1);
});

test("SC-01 accepts publishable and legacy anon keys and rejects privileged formats", () => {
  const jwt = (role: string) =>
    [
      Buffer.from(JSON.stringify({ alg: "HS256" })).toString("base64url"),
      Buffer.from(JSON.stringify({ role })).toString("base64url"),
      "fixture",
    ].join(".");
  expect(supabasePublicKey.safeParse("sb_publishable_fixture").success).toBe(true);
  expect(supabasePublicKey.safeParse(jwt("anon")).success).toBe(true);
  expect(supabasePublicKey.safeParse("sb_secret_fixture").success).toBe(false);
  expect(supabasePublicKey.safeParse(jwt("service_role")).success).toBe(false);
});
