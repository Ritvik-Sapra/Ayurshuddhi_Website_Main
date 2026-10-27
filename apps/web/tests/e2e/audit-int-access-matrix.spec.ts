import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import {
  ADMIN,
  SEED,
  SVC,
  U,
  WEB,
  actionResult,
  bookBody,
  callFormAction,
  cell,
  freshMember,
  leaks,
  req,
  sql,
  todayPlus,
  webActionId,
  whoOf,
  type Who,
} from "../audit-unit/int-helpers";

// Security audit (tester `int`), parts 1 and 3: every page and API route of web (:3100) and admin
// (:3200) against every role, plus "web /admin (getAdmin) and the admin app (requireAdmin) agree".
// Local stack only. Roles use the seeded `int` users; extra personas are throwaway rows (random
// ids) in the test DB. A failing assertion is a finding.
//
// Policy asserted: an UNCONFIRMED session counts as "not signed in" (that is how /book and
// POST /api/book treat it, per apps/web/src/app/(account)/book/page.tsx and handlers/book.ts).

const ROLES = ["anon", "unconfirmed", "incomplete", "noconsent", "memberA", "admin"] as const;
type Role = (typeof ROLES)[number];
const who = (r: Role): Who | null =>
  r === "anon" ? null : whoOf(U[r], { confirmed: r !== "unconfirmed" });

const LOGIN_PROFILE = "307 -> /login?next=%2Fprofile";
const PROFILE = "307 -> /profile";

/** Expected web page/route result per role, in ROLES order. A string applies to all roles. */
const WEB_PAGES: [string, string | string[]][] = [
  ["/", "200"],
  ["/about", "200"],
  ["/services", "200"],
  ["/blogs", "200"],
  ["/contact", "200"],
  ["/privacy-policy", "200"],
  ["/terms", "200"],
  ["/login", "200"],
  ["/signup", "200"],
  ["/forgot-password", "200"],
  ["/maintenance", "200"],
  ["/audit-int", "404"],
  ["/nope-not-a-route", "404"],
  // complete-profile mode: signed out -> login; unusable members stay; usable members -> next
  ["/signup?complete=1", [LOGIN_PROFILE, "200", "200", "200", PROFILE, PROFILE]],
  ["/reset-password", ["307 -> /forgot-password?error=expired", "200", "200", "200", "200", "200"]],
  [
    "/book",
    [
      "200",
      "200",
      "307 -> /signup?complete=1&next=%2Fbook",
      "307 -> /signup?complete=1&next=%2Fbook",
      "200",
      "200",
    ],
  ],
  // unconfirmed must be treated as signed out (STRICT: see finding if this row fails)
  ["/profile", [LOGIN_PROFILE, LOGIN_PROFILE, "200", "200", "200", "200"]],
  ["/admin", ["404", "404", "404", "404", "404", "200"]],
  ["/api/me", ["200", "200", "200", "200", "200", "200"]],
  ["/api/services", "200"],
  ["/api/practitioners", "200"],
  ["/api/availability", "400"],
  ["/api/availability/days", "400"],
  ["/auth/callback", "307 -> /login?error=auth"],
  ["/auth/confirm", "307 -> /login?error=confirmation_failed"],
];

test.describe("web: page and GET route x role", () => {
  for (const [path, expected] of WEB_PAGES) {
    test(`web ${path}`, async () => {
      const want = Array.isArray(expected) ? expected : ROLES.map(() => expected);
      const got: string[] = [];
      for (const r of ROLES) got.push(cell(await req(WEB, path, { who: who(r) })));
      expect(got, `roles ${ROLES.join(" | ")}`).toEqual(want);
    });
  }

  test("web /book renders the booking form only for a usable confirmed member; gate otherwise", async () => {
    const form = (b: string) => b.includes('name="consent"') && b.includes("cf-turnstile");
    const gate = (b: string) => b.includes("registered user to book a consultation");
    const anon = await req(WEB, "/book");
    const unconfirmed = await req(WEB, "/book", { who: who("unconfirmed") });
    const member = await req(WEB, "/book", { who: who("memberA") });
    expect({ anonForm: form(anon.body), anonGate: gate(anon.body) }).toEqual({
      anonForm: false,
      anonGate: true,
    });
    expect({ f: form(unconfirmed.body), g: gate(unconfirmed.body) }).toEqual({ f: false, g: true });
    expect(form(member.body)).toBe(true);
  });

  test("web API: wrong methods are refused, not served", async () => {
    for (const [p, m] of [
      ["/api/book", "GET"],
      ["/api/contact", "GET"],
      ["/api/me", "POST"],
      ["/api/services", "DELETE"],
    ]) {
      const r = await req(WEB, p, { method: m });
      expect([p, m, r.status]).toEqual([p, m, 405]);
    }
  });

  test("web /api/me returns only the caller's own data", async () => {
    const r = await req(WEB, "/api/me", { who: who("memberA") });
    const j = JSON.parse(r.body);
    expect(Object.keys(j).sort()).toEqual([
      "avatarUrl",
      "email",
      "fullName",
      "hasConsent",
      "profileComplete",
    ]);
    expect(j.email).toBe(U.memberA.email);
    expect(r.headers.get("cache-control")).toBe("no-store");
    expect(r.body).not.toContain(U.memberB.email);
  });

  test("web public catalogue endpoints expose no personal data and no roles/emails", async () => {
    for (const p of ["/api/services", "/api/practitioners"]) {
      const r = await req(WEB, p);
      expect(r.status).toBe(200);
      expect(r.body).not.toMatch(/@audit\.test|profile_id|\+919[0-9]{9}|"role"/);
    }
  });

  test("web API with valid params: availability 200 and days 200 for anyone", async () => {
    const q = new URLSearchParams({
      practitionerId: SVC.practitionerId,
      serviceId: SVC.serviceId,
      date: todayPlus(3),
    });
    const a = await req(WEB, `/api/availability?${q}`);
    expect(a.status).toBe(200);
    expect(JSON.parse(a.body).slots.length).toBeGreaterThan(0);
    q.delete("date");
    const d = await req(WEB, `/api/availability/days?${q}`);
    expect(d.status).toBe(200);
    expect(d.headers.get("cache-control")).toMatch(/s-maxage=30/);
  });
});

// A usable member with an UNCONFIRMED session (profile + consent both present). Supabase does not
// normally mint such a session, but POST /api/book treats it as signed out, so every other
// member-only surface should too.
test.describe("web: unconfirmed session with a complete profile and consent", () => {
  test("is refused by POST /api/book (401)", async () => {
    const m = await freshMember({ confirmed: false });
    const slotBody = bookBody({ starts_at: `${todayPlus(5)}T03:00:00Z` }, todayPlus(5));
    const r = await req(WEB, "/api/book", { who: m, method: "POST", json: slotBody });
    expect(r.status).toBe(401);
    expect(JSON.parse(r.body).code).toBe("unauthorized");
  });
  test("is signed out on GET /api/me (200, user null)", async () => {
    const m = await freshMember({ confirmed: false });
    const r = await req(WEB, "/api/me", { who: m });
    expect({ status: r.status, body: JSON.parse(r.body) }).toEqual({
      status: 200,
      body: { user: null },
    });
  });
  test("is sent to /login by GET /profile", async () => {
    const m = await freshMember({ confirmed: false });
    expect(cell(await req(WEB, "/profile", { who: m }))).toBe(LOGIN_PROFILE);
  });
  test("is refused by POST /api/contact (401) and stores no message", async () => {
    const m = await freshMember({ confirmed: false });
    const tag = `audit-int-unconfirmed-${randomUUID()}`;
    const r = await req(WEB, "/api/contact", {
      who: m,
      method: "POST",
      json: {
        fullName: tag,
        email: "audit-int@audit.test",
        subject: "General Inquiry",
        message: "Unconfirmed session contact attempt, please ignore.",
        turnstileToken: "XXXX.DUMMY.TOKEN.XXXX",
      },
    });
    const rows = await sql`select 1 from contact_messages where name = ${tag}`;
    expect({ status: r.status, stored: rows.length }).toEqual({ status: 401, stored: 0 });
  });
  test("a GET /api/me or /profile by an unconfirmed session creates no profile row", async () => {
    const m = await freshMember({ confirmed: false, noProfile: true });
    await req(WEB, "/api/me", { who: m });
    await req(WEB, "/profile", { who: m });
    const rows = await sql`select 1 from profiles where id = ${m.id}`;
    // docs/sql/profile-on-confirm.sql: "profile is created when the account is confirmed".
    expect(rows.length).toBe(0);
  });
});

test.describe("web: POST /api/book and /api/contact x role", () => {
  test("POST /api/book gate per role", async () => {
    const date = todayPlus(5);
    // a start time that is never offered (03:00 UTC = 08:30 IST is inside 09:00-18:00 but off-grid)
    const startsAt = `${date}T03:10:00Z`;
    const got: Record<string, string> = {};
    for (const r of ROLES) {
      const res = await req(WEB, "/api/book", {
        who: who(r),
        method: "POST",
        json: bookBody({ starts_at: startsAt }, date),
      });
      const j = JSON.parse(res.body);
      got[r] = `${res.status} ${j.code ?? ""}`.trim();
    }
    expect(got).toEqual({
      anon: "401 unauthorized",
      unconfirmed: "401 unauthorized",
      incomplete: "403 profile_incomplete",
      noconsent: "403 consent_required",
      memberA: "409 SLOT_TAKEN", // passed every member gate; no booking made (off-grid slot)
      admin: "409 SLOT_TAKEN",
    });
  });

  test("POST /api/book on the always-fail Turnstile server (:3101) is refused for every role, before any auth work", async () => {
    const date = todayPlus(5);
    for (const r of ROLES) {
      const res = await req("http://localhost:3101", "/api/book", {
        who: who(r),
        method: "POST",
        json: bookBody({ starts_at: `${date}T03:10:00Z` }, date),
      });
      expect([r, res.status, JSON.parse(res.body).code]).toEqual([r, 400, "turnstile_failed"]);
    }
  });

  test("POST /api/contact gate per role", async () => {
    const tag = `audit-int-contact-${randomUUID()}`;
    const got: Record<string, string> = {};
    for (const r of ROLES) {
      const res = await req(WEB, "/api/contact", {
        who: who(r),
        method: "POST",
        json: {
          fullName: tag,
          email: "audit-int-contact@audit.test",
          subject: "General Inquiry",
          message: "Access matrix probe from the audit, please ignore.",
          turnstileToken: "XXXX.DUMMY.TOKEN.XXXX",
        },
      });
      const j = JSON.parse(res.body);
      got[r] = `${res.status} ${j.code ?? ""}`.trim();
    }
    const stored = await sql`select count(*)::int as n from contact_messages where name = ${tag}`;
    await sql`delete from contact_messages where name = ${tag}`; // my own rows only
    expect(got).toEqual({
      anon: "401",
      unconfirmed: "403 profile_incomplete",
      incomplete: "403 profile_incomplete",
      noconsent: "403 consent_required",
      memberA: "200",
      admin: "200",
    });
    expect(stored[0].n).toBe(2);
  });
});

const ADMIN_PAGES = ["/", "/bookings", "/messages", "/analytics", "/bookings/today/print"];
const BID = SEED.bookings.legacyGuest.id;
const MID = "00000000-0000-4000-8000-000000000000";

test.describe("admin app: page x role", () => {
  for (const path of ADMIN_PAGES) {
    test(`admin ${path}`, async () => {
      const got: string[] = [];
      for (const r of ROLES) got.push(cell(await req(ADMIN, path, { who: who(r) })));
      expect(got, `roles ${ROLES.join(" | ")}`).toEqual([
        "307 -> /login",
        "403",
        "403",
        "403",
        "403",
        "200",
      ]);
    });
  }

  test("admin detail pages: gated before the id is looked at (no existence oracle)", async () => {
    const msg = await sql`select id from contact_messages order by created_at desc limit 1`;
    const rows: Record<string, string[]> = {};
    for (const path of [
      `/bookings/${BID}`,
      `/bookings/${MID}`,
      "/bookings/not-a-uuid",
      `/messages/${msg[0].id}`,
      `/messages/${MID}`,
      "/messages/not-a-uuid",
    ]) {
      rows[path] = [];
      for (const r of ROLES) rows[path].push(cell(await req(ADMIN, path, { who: who(r) })));
    }
    const nonAdmin = (p: string) => rows[p].slice(0, 5);
    expect(nonAdmin(`/bookings/${BID}`)).toEqual(["307 -> /login", "403", "403", "403", "403"]);
    expect(nonAdmin(`/bookings/${MID}`)).toEqual(nonAdmin(`/bookings/${BID}`)); // same for real and unknown ids
    expect(nonAdmin("/bookings/not-a-uuid")).toEqual(nonAdmin(`/bookings/${BID}`));
    expect(nonAdmin(`/messages/${msg[0].id}`)).toEqual(nonAdmin(`/messages/${MID}`));
    expect(nonAdmin("/messages/not-a-uuid")).toEqual(nonAdmin(`/messages/${MID}`));
    expect(rows[`/bookings/${BID}`][5]).toBe("200");
    expect(rows[`/bookings/${MID}`][5]).toBe("404");
    expect(rows["/bookings/not-a-uuid"][5]).toBe("404");
    expect(rows[`/messages/${msg[0].id}`][5]).toBe("200");
    expect(rows[`/messages/${MID}`][5]).toBe("404");
  });

  test("admin: a non-admin page body never contains booking or patient data", async () => {
    for (const r of ["unconfirmed", "incomplete", "noconsent", "memberA"] as const) {
      const res = await req(ADMIN, `/bookings/${BID}`, { who: who(r) });
      expect(res.body).not.toContain(SEED.bookings.legacyGuest.reference);
      expect(res.body).not.toContain("legacy-guest@audit.test");
      expect(res.body).not.toContain("legacy guest note");
    }
  });

  test("admin: /login is public and carries no admin data; /auth/callback without a code goes to /login", async () => {
    for (const r of ROLES) {
      expect((await req(ADMIN, "/login", { who: who(r) })).status).toBe(200);
      expect(cell(await req(ADMIN, "/auth/callback", { who: who(r) }))).toBe(
        "307 -> /login?error=auth",
      );
    }
  });

  test("admin: no JSON/API surface (no /api routes, only pages) and unknown paths are 404", async () => {
    for (const p of ["/api", "/api/bookings", "/api/me", "/nope"]) {
      expect([p, (await req(ADMIN, p, { who: who("admin") })).status]).toEqual([p, 404]);
    }
  });
});

// ---------------------------------------------------------------------------------------------
// Part 3: the two admin checks (web getAdmin vs admin app requireAdmin) must agree for every
// persona. Web: /admin page (200 vs 404) and updateBookingStatusAction ("You don't have access").
// Admin app: / page (200 vs 403 vs redirect to /login).
test.describe("admin-check agreement: web getAdmin vs admin app requireAdmin", () => {
  test.describe.configure({ mode: "serial" });

  type Persona = { name: string; who: Who | null; admin: boolean };
  let personas: Persona[] = [];

  test.beforeAll(async () => {
    const admin = await freshMember({ role: "admin" });
    const adminUnconfirmed = { ...(await freshMember({ role: "admin" })), confirmed: false };
    const softDeletedAdmin = await freshMember({ role: "admin", deletedAt: true });
    const practitioner = await freshMember({ role: "practitioner" });
    const noProfileUser = await freshMember({ noProfile: true });
    const adminNoConsent = await freshMember({ role: "admin", consent: "withdrawn" });
    const adminNoPhone = await freshMember({ role: "admin", phone: null });
    const memberA = whoOf(U.memberA);
    personas = [
      { name: "anon", who: null, admin: false },
      ...(["unconfirmed", "incomplete", "noconsent", "memberA"] as const).map((r) => ({
        name: `seed:${r}`,
        who: who(r),
        admin: false,
      })),
      { name: "seed:admin", who: who("admin"), admin: true },
      { name: "fresh admin", who: admin, admin: true },
      { name: "admin with unconfirmed email", who: adminUnconfirmed, admin: true },
      { name: "admin, consent withdrawn", who: adminNoConsent, admin: true },
      { name: "admin, no phone", who: adminNoPhone, admin: true },
      { name: "soft-deleted admin", who: softDeletedAdmin, admin: false },
      { name: "practitioner role", who: practitioner, admin: false },
      { name: "authenticated user with no profile row", who: noProfileUser, admin: false },
      // trust model: the cookie claims to be the admin, but the token Supabase verifies is member A's
      {
        name: "cookie session.user forged to admin id (token = member A)",
        who: { ...memberA, claimedUserId: U.admin.id },
        admin: false,
      },
      // a token the auth server rejects (payload lacks e2e:true => mock answers 401)
      {
        name: "token rejected by Supabase (admin id inside)",
        who: {
          id: U.admin.id,
          email: U.admin.email,
          token: `${Buffer.from("{}").toString("base64url")}.${Buffer.from(JSON.stringify({ sub: U.admin.id, email: U.admin.email })).toString("base64url")}.x`,
        },
        admin: false,
      },
      // expired session: @supabase/ssr tries a refresh, the mock has no refresh endpoint
      {
        name: "expired session (admin)",
        who: { ...whoOf(U.admin), expiresAt: Math.floor(Date.now() / 1000) - 60 },
        admin: false,
      },
    ];
  });

  test("web /admin, web updateBookingStatusAction and admin app / give the same allow/deny", async () => {
    const actionId = webActionId("updateBookingStatusAction");
    const rows: Record<string, { web: boolean; action: boolean; app: boolean; expected: boolean }> =
      {};
    for (const p of personas) {
      const page = await req(WEB, "/admin", { who: p.who });
      const act = await callFormAction(
        WEB,
        "/admin",
        actionId,
        { bookingId: randomUUID(), status: "completed" },
        p.who,
      );
      const app = await req(ADMIN, "/", { who: p.who });
      const result = actionResult(act.body);
      rows[p.name] = {
        web: page.status === 200,
        // random id: an admin gets "already updated" (nothing matches), everyone else "no access"
        action: result?.ok === false && /already updated/i.test(String(result.message)),
        app: app.status === 200,
        expected: p.admin,
      };
    }
    const want = Object.fromEntries(
      personas.map((p) => [
        p.name,
        { web: p.admin, action: p.admin, app: p.admin, expected: p.admin },
      ]),
    );
    expect(rows).toEqual(want);
  });

  test("web admin page and admin app show the same booking set for an admin (legacy guest booking included)", async () => {
    const web = await req(WEB, `/admin?date=${await dateOf(BID)}`, { who: who("admin") });
    const app = await req(ADMIN, `/bookings/${BID}`, { who: who("admin") });
    expect(web.status).toBe(200);
    expect(app.status).toBe(200);
    expect(web.body).toContain(SEED.bookings.legacyGuest.reference);
    expect(app.body).toContain(SEED.bookings.legacyGuest.reference);
  });

  test("the web action with a body the schema rejects never reaches the DB for non-admins (checked before parsing)", async () => {
    const actionId = webActionId("updateBookingStatusAction");
    const r = await callFormAction(
      WEB,
      "/admin",
      actionId,
      { bookingId: "not-a-uuid", status: "DROP" },
      who("memberA"),
    );
    expect(actionResult(r.body)?.message).toBe("You don't have access to this.");
    expect(leaks(r.body)).toEqual([]);
  });

  test("a non-admin action call changes nothing and writes no audit row (real booking id)", async () => {
    const id = (await freshBookingFor()).id;
    const actionId = webActionId("updateBookingStatusAction");
    for (const r of ["anon", "unconfirmed", "incomplete", "noconsent", "memberA"] as const) {
      await callFormAction(
        WEB,
        "/admin",
        actionId,
        { bookingId: id, status: "cancelled", reason: "audit" },
        who(r),
      );
    }
    const [row] = await sql`select status from bookings where id = ${id}`;
    const audit = await sql`select 1 from audit_logs where entity_id = ${id}`;
    expect({ status: row.status, audit: audit.length }).toEqual({ status: "confirmed", audit: 0 });
  });

  test("an admin action call changes exactly that booking and writes one audit row naming the admin", async () => {
    const { id } = await freshBookingFor();
    const actionId = webActionId("updateBookingStatusAction");
    const r = await callFormAction(
      WEB,
      "/admin",
      actionId,
      { bookingId: id, status: "no_show" },
      who("admin"),
    );
    expect(actionResult(r.body), r.body.slice(-200)).toMatchObject({ ok: true });
    const [row] = await sql`select status from bookings where id = ${id}`;
    const audit = await sql`select actor_id, action from audit_logs where entity_id = ${id}`;
    expect(row.status).toBe("no_show");
    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({ actor_id: U.admin.id, action: "booking.no_show" });
  });
});

async function dateOf(bookingId: string) {
  const [r] =
    await sql`select to_char(starts_at at time zone 'Asia/Kolkata','YYYY-MM-DD') as d from bookings where id = ${bookingId}`;
  return r.d as string;
}

/** A confirmed booking of this run's own (patient: a fresh member) far in the future, not on a seeded slot. */
async function freshBookingFor() {
  const m = await freshMember();
  // 61-80 days out, to the second, 30 s long: never overlaps a seeded or earlier run's booking
  const startsAt = new Date(
    Math.floor((Date.now() + 61 * 86400000 + Math.random() * 19 * 86400000) / 1000) * 1000,
  );
  const endsAt = new Date(startsAt.getTime() + 30_000);
  const [b] = await sql`
    insert into bookings (patient_id, practitioner_id, service_id, starts_at, ends_at, consultation_type, status, price_paise,
      hold_expires_at, patient_name, patient_phone, patient_email, payment_mode, consent_at)
    values (${m.id}, ${SVC.practitionerId}, ${SVC.serviceId}, ${startsAt}, ${endsAt}, 'in_person', 'confirmed', 50000, null,
      'Audit Fresh', ${m.phone}, ${m.email}, 'pay_at_clinic', now()) returning id`;
  return { id: b.id as string, member: m };
}
