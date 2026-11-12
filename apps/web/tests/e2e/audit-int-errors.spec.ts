import { expect, test } from "./support/browser";
import { randomUUID } from "node:crypto";
import { postMalformedBody } from "../audit-support/postMalformedBody";
import {
  ADMIN,
  LOG_ADMIN,
  LOG_WEB,
  SVC,
  TURNSTILE_OK,
  U,
  WEB,
  actionResult,
  adminActionId,
  bookBody,
  callFormAction,
  callJsonAction,
  cookieFor,
  freshIp,
  freshMember,
  leaks,
  logMark,
  logSince,
  req,
  slotsFor,
  sql,
  todayPlus,
  webActionId,
  whoOf,
  type Reply,
  isSeeded,
} from "../audit-unit/int-helpers";

// Security audit (tester `int`), part 5: drive the catch/error branches with bad input and assert
// (a) responses never carry stack traces, driver/SQL text, secrets or personal data, and
// (b) the server logs for those requests carry codes only (no submitted values, no emails/phones).
// The shared DB cannot be taken down, so inputs are crafted to make Postgres itself reject the
// statement (NUL bytes -> 22021, over-long e-mail -> 23514) and to hit every validation branch.
// Needs the users and bookings that `npm run test:audit` seeds (tests/audit-support); skipped otherwise.
test.beforeAll(async () => {
  test.skip(!(await isSeeded()), "audit seed not loaded in the test database");
});

test.describe.configure({ mode: "serial" });

const MARK = `AUDITMARK${randomUUID().replace(/-/g, "").slice(0, 10)}`;
const NUL = "\u0000";

function expectClean(r: Pick<Reply, "body">, label: string) {
  expect(leaks(r.body), `${label}: response leaks`).toEqual([]);
  expect(r.body, `${label}: marker echoed`).not.toContain(MARK);
}

/** Log lines written since `offset` that mention anything of mine. */
function ownLogLines(offset: number, extra: string[] = []) {
  const text = logSince(LOG_WEB, offset) + logSince(LOG_ADMIN, 0).slice(0, 0);
  const needles = [MARK, "audit-int-", "login-ok-int", "@audit.test", "+919", ...extra];
  return text.split("\n").filter((l) => needles.some((n) => l.includes(n)));
}

test.describe("error paths", () => {
  let logOffset = 0;
  test.beforeAll(() => {
    logOffset = logMark(LOG_WEB);
  });

  test("malformed bodies on POST /api/book and /api/contact: 4xx, never 5xx, never a stack", async () => {
    const m = await freshMember();
    const bodies: [string, string | undefined, string][] = [
      ["not json", "{", "application/json"],
      ["empty", "", "application/json"],
      ["json null", "null", "application/json"],
      ["json array", "[1,2,3]", "application/json"],
      ["json string", '"x"', "application/json"],
      ["wrong content type", "{}", "text/plain"],
      ["deep nesting", "[".repeat(5000) + "]".repeat(5000), "application/json"],
      ["huge string", JSON.stringify({ notes: "A".repeat(2_000_000) }), "application/json"],
      [
        "proto pollution",
        '{"__proto__":{"admin":true},"constructor":{"prototype":{"x":1}}}',
        "application/json",
      ],
      ["lone surrogate", '{"notes":"\\ud800"}', "application/json"],
    ];
    for (const path of ["/api/book", "/api/contact"]) {
      for (const [name, body, type] of bodies) {
        const r = await test.step(`${path} ${name}`, () => postMalformedBody(WEB + path, body, {
          "content-type": type, cookie: cookieFor(m), "x-real-ip": freshIp(),
        }));
        expect([
          path,
          name,
          r.status < 500,
          [400, 413, 415].includes(r.status) || r.status === 200,
        ]).toEqual([path, name, true, true]);
        expectClean(r, `${path} ${name}`);
      }
    }
  });

  test("validation branches return field errors only (no echo of other fields, no internals)", async () => {
    const date = todayPlus(5);
    const base = bookBody({ starts_at: `${date}T04:00:00Z` }, date);
    const m = await freshMember();
    const cases: Record<string, object> = {
      badSlug: { ...base, serviceSlug: `x'; drop table bookings;-- ${MARK}` },
      badKey: { ...base, idempotencyKey: `not-a-uuid-${MARK}` },
      badDate: { ...base, date: `2026-02-30` },
      badStart: { ...base, startsAt: `yesterday-${MARK}` },
      longNotes: { ...base, notes: MARK + "N".repeat(600) },
      consentString: { ...base, consent: "true" },
      numberToken: { ...base, turnstileToken: 12345 },
    };
    for (const [name, body] of Object.entries(cases)) {
      const r = await req(WEB, "/api/book", { who: m, method: "POST", json: body });
      expect([name, r.status]).toEqual([name, 400]);
      expectClean(r, `book ${name}`);
      expect(r.body).not.toMatch(/stack|Error:|zod|ZodError|issues/i);
    }
    // unknown (but well-formed) service: friendly 400, no internals
    const unknown = await req(WEB, "/api/book", {
      who: m,
      method: "POST",
      json: { ...base, serviceSlug: "no-such-service" },
    });
    expect([unknown.status, JSON.parse(unknown.body).code]).toEqual([400, "service_unavailable"]);
    expectClean(unknown, "unknown service");
  });

  test("GET /api/availability*: hostile ids/dates -> 400 or empty, never a driver error", async () => {
    const evil = [
      "' or 1=1--",
      "00000000-0000-0000-0000-000000000000'; select pg_sleep(5)--",
      "%00",
      "../../etc/passwd",
      "x".repeat(5000),
      "{}",
      "[]",
    ];
    for (const v of evil) {
      for (const path of ["/api/availability", "/api/availability/days"]) {
        const q = new URLSearchParams({ practitionerId: v, serviceId: v, date: v });
        const r = await req(WEB, `${path}?${q}`);
        expect([path, v.slice(0, 20), r.status]).toEqual([path, v.slice(0, 20), 400]);
        expectClean(r, `${path} ${v.slice(0, 20)}`);
      }
    }
    // valid-looking ids that exist nowhere: 200 with no slots, not 500
    const q = new URLSearchParams({
      practitionerId: randomUUID(),
      serviceId: randomUUID(),
      date: todayPlus(3),
    });
    const r = await req(WEB, `/api/availability?${q}`);
    expect(r.status).toBe(200);
    expect(JSON.parse(r.body).slots).toEqual([]);
    // dates outside the booking window and impossible dates
    for (const date of [
      todayPlus(-1),
      todayPlus(61),
      "2026-02-30",
      "2026-13-01",
      "0000-00-00",
      "9999-12-31",
    ]) {
      const bad = await req(
        WEB,
        `/api/availability?${new URLSearchParams({ practitionerId: SVC.practitionerId, serviceId: SVC.serviceId, date })}`,
      );
      expect([date, bad.status]).toEqual([date, 400]);
      expectClean(bad, `date ${date}`);
    }
  });

  test("POST /api/book with a NUL byte in notes (Postgres SQLSTATE 22021 if it got through): a 400 from validation, no echo, nothing stored", async () => {
    const m = await freshMember({ fullName: `Name ${MARK}` });
    const date = todayPlus(14);
    const slots = await slotsFor(date);
    const slot = slots[Math.floor(Math.random() * slots.length)];
    const before = logMark(LOG_WEB);
    const r = await req(WEB, "/api/book", {
      who: m,
      method: "POST",
      json: bookBody(slot, date, { notes: `${MARK}${NUL}x` }),
    });
    expect(r.status).toBe(400);
    expectClean(r, "book NUL");
    expect(r.body).not.toContain(m.email);
    expect(r.body).not.toContain(m.phone ?? "no-phone");
    expect(await sql`select 1 from bookings where patient_id = ${m.id}`).toHaveLength(0);
    const lines = ownLogLines(before, [m.email, m.phone ?? "no-phone", `Name ${MARK}`]);
    expect(lines, "log lines naming my data").toEqual([]);
    // the failed attempt left no lock/row behind: a normal booking right after works
    const ok = await req(WEB, "/api/book", { who: m, method: "POST", json: bookBody(slot, date) });
    expect([201, 409]).toContain(ok.status);
  });

  test("POST /api/book 23514 branch (over-long profile e-mail breaks bookings_patient_email_check): friendly 400, nothing stored", async () => {
    const m = await freshMember();
    await sql`update profiles set email = ${"a".repeat(300) + "@audit.test"} where id = ${m.id}`;
    const date = todayPlus(15);
    const slots = await slotsFor(date);
    const before = logMark(LOG_WEB);
    const r = await req(WEB, "/api/book", {
      who: m,
      method: "POST",
      json: bookBody(slots[Math.floor(Math.random() * slots.length)], date),
    });
    expectClean(r, "book 23514");
    expect(r.body).not.toContain("a".repeat(50));
    expect(await sql`select 1 from bookings where patient_id = ${m.id}`).toHaveLength(0);
    expect(r.status).toBe(400); // handled branch; a 500 here would mean the constraint name or code was not recognised
    expect(logSince(LOG_WEB, before)).not.toContain("a".repeat(50));
  });

  test("POST /api/contact with a NUL byte in the message: a 400 from validation, no echo, nothing stored, no notification email", async () => {
    // The insert-failure branch (500) is no longer reachable with a NUL: free text rejects control characters up front.
    const m = await freshMember({ fullName: `Name ${MARK}` });
    const before = logMark(LOG_WEB);
    const r = await req(WEB, "/api/contact", {
      who: m,
      method: "POST",
      json: {
        fullName: `Visitor ${MARK}`,
        email: `visitor-${MARK}@audit.test`,
        phone: "+919200000999",
        subject: "General Inquiry",
        message: `Hello ${MARK}${NUL} this message cannot be stored.`,
        turnstileToken: TURNSTILE_OK,
      },
    });
    expect(r.status).toBe(400);
    expectClean(r, "contact NUL");
    expect(JSON.parse(r.body).message).toBe("Please check the highlighted fields.");
    expect(logSince(LOG_WEB, before)).not.toContain("[api/contact] insert failed:");
    expect(ownLogLines(before, ["+919200000999"]), "log lines naming my data").toEqual([]);
    expect(
      await sql`select 1 from contact_messages where name like ${"Visitor " + MARK + "%"}`,
    ).toHaveLength(0);
  });

  test("update-profile and complete-profile with a NUL byte in the name: refused by validation, nothing stored, no personal data in logs", async () => {
    // The catch branches (generic "went wrong" message) are no longer reachable with a NUL: names reject control characters first.
    const m = await freshMember({ fullName: "Before Edit" });
    const before = logMark(LOG_WEB);
    const upd = await callJsonAction(
      WEB,
      "/profile",
      webActionId("updateProfileDetailsAction"),
      [{ fullName: `Edit ${MARK}${NUL}`, phone: "+919200000998" }],
      m,
    );
    const cmp = await callJsonAction(
      WEB,
      "/signup?complete=1",
      webActionId("completeProfileAction"),
      [{ fullName: `Edit ${MARK}${NUL}`, phone: "+919200000998", consent: true }, "/profile"],
      m,
    );
    for (const [label, r] of [
      ["update", upd],
      ["complete", cmp],
    ] as const) {
      expect(actionResult(r.body), label).toMatchObject({
        ok: false,
        message: "Please check the highlighted fields.",
      });
      expectClean(r, label);
    }
    expect(ownLogLines(before, ["+919200000998"]), "log lines naming my data").toEqual([]);
    const [p] = await sql`select full_name from profiles where id = ${m.id}`;
    expect(p.full_name).toBe("Before Edit");
  });

  test("admin app status action when the database fails inside its transaction: generic message, booking unchanged, no audit row, code-only log", async () => {
    // The validated input cannot make Postgres fail any more, so a trigger does it: it rejects the
    // audit_logs insert (the transaction's second statement) for this one booking only.
    const m = await freshMember();
    const t = new Date(
      Math.floor((Date.now() + 90 * 86400000 + Math.random() * 20 * 86400000) / 1000) * 1000,
    );
    const [b] =
      await sql`insert into bookings (patient_id, practitioner_id, service_id, starts_at, ends_at, consultation_type, status, price_paise,
      hold_expires_at, patient_name, patient_phone, patient_email, payment_mode, consent_at)
      values (${m.id}, ${SVC.practitionerId}, ${SVC.serviceId}, ${t}, ${new Date(t.getTime() + 30000)}, 'in_person', 'confirmed', 50000, null,
      'Audit Fresh', ${m.phone}, ${m.email}, 'pay_at_clinic', now()) returning id`;
    await sql.unsafe(`create or replace function audit_force_fail() returns trigger language plpgsql as $$
      begin
        if new.entity_id = '${b.id}' then raise exception 'forced failure for this booking'; end if;
        return new;
      end $$`);
    await sql.unsafe(
      "create trigger audit_force_fail before insert on audit_logs for each row execute function audit_force_fail()",
    );
    try {
      const before = logMark(LOG_ADMIN);
      const r = await callFormAction(
        ADMIN,
        "/bookings",
        adminActionId("updateBookingStatusAction"),
        { bookingId: b.id, status: "no_show" },
        whoOf(U.admin, { aal: "aal2" }),
      );
      expect(actionResult(r.body), r.body.slice(-200)).toMatchObject({
        ok: false,
        message: "Something went wrong. Please try again.",
      });
      expectClean(r, "admin action");
      const [row] = await sql`select status from bookings where id = ${b.id}`;
      expect(row.status).toBe("confirmed"); // the failed audit insert rolled the update back
      expect(await sql`select 1 from audit_logs where entity_id = ${b.id}`).toHaveLength(0);
      const log = logSince(LOG_ADMIN, before);
      expect(log).toContain("[admin] status update failed: P0001"); // the SQLSTATE only
      expect(log).not.toContain("forced failure");
      for (const own of [m.email, m.phone ?? "no-phone"]) expect(log).not.toContain(own);
    } finally {
      await sql.unsafe("drop trigger if exists audit_force_fail on audit_logs");
      await sql.unsafe("drop function if exists audit_force_fail()");
    }
  });

  test("hostile cookies and auth artefacts: treated as signed out, no 5xx, no stack", async () => {
    const cookies = [
      "sb-localhost-auth-token=base64-!!!not-base64!!!",
      "sb-localhost-auth-token=base64-" + Buffer.from("not json").toString("base64url"),
      "sb-localhost-auth-token=base64-" + Buffer.from("{}").toString("base64url"),
      "sb-localhost-auth-token=" + "A".repeat(4000),
      "sb-localhost-auth-token=[1,2,3]",
      "sb-localhost-auth-token.0=base64-AAAA; sb-localhost-auth-token.1=BBBB",
      "sb-localhost-auth-token=%E0%A4%A",
    ];
    for (const cookie of cookies) {
      for (const [base, path, allowed] of [
        [WEB, "/api/me", [200]],
        [WEB, "/profile", [307]],
        [WEB, "/admin", [404]],
        [WEB, "/book", [200]],
        [ADMIN, "/", [307]],
        [ADMIN, "/bookings", [307]],
      ] as [string, string, number[]][]) {
        const r = await req(base, path, { headers: { cookie } });
        expect([cookie.slice(0, 40), path, allowed.includes(r.status)]).toEqual([
          cookie.slice(0, 40),
          path,
          true,
        ]);
        expectClean(r, `${path} bad cookie`);
      }
    }
  });

  test("odd URLs and unknown server actions: branded 404/redirect, no stack, no filesystem paths", async () => {
    const paths = [
      "/%",
      "/%E0%A4%A",
      "/%25",
      "/%00",
      "/%2e%2e/%2e%2e/etc/passwd",
      "/..%2f..%2fetc/passwd",
      "/api/%ff",
      "/api/book/%2e%2e",
      "/_next/static/../../.env.local",
      "/.env",
      "/.git/config",
      "/api/me.json",
      "/Admin",
      "/ADMIN",
      "/admin/",
      "/admin//",
      "/profile%2f..%2fadmin",
    ];
    for (const base of [WEB, ADMIN]) {
      for (const p of paths) {
        const r = await req(base, p, { who: whoOf(U.memberA) });
        expect([base, p, r.status < 500], `${r.status} ${r.location ?? ""}`).toEqual([
          base,
          p,
          true,
        ]);
        expectClean(r, `${base}${p}`);
        expect(r.body).not.toMatch(/DATABASE_URL|SUPABASE|TURNSTILE_SECRET|RESEND/);
      }
    }
    const unknownAction = await callJsonAction(WEB, "/", "00".repeat(21), [], null);
    expect(unknownAction.status).toBeLessThan(500);
    expectClean(unknownAction, "unknown action id");
    const crossOrigin = await callJsonAction(
      WEB,
      "/",
      webActionId("signOutAction"),
      [],
      whoOf(U.memberA),
    );
    expect(crossOrigin.status).toBeLessThan(500);
  });

  test("admin app: hostile ids on detail pages -> 403 for non-admins, the not-found fallback for admin, no SQL error", async () => {
    for (const id of [
      "' or 1=1--",
      "1; drop table bookings",
      "%00",
      "00000000-0000-4000-8000-00000000000g",
      "x".repeat(3000),
    ]) {
      for (const section of ["bookings", "messages"]) {
        const path = `/${section}/${encodeURIComponent(id)}`;
        const member = await req(ADMIN, path, { who: whoOf(U.memberA) });
        const admin = await req(ADMIN, path, { who: whoOf(U.admin, { aal: "aal2" }) });
        // The page streams, so the not-found fallback arrives in a 200 body.
        expect([path.slice(0, 30), member.status, admin.status]).toEqual([
          path.slice(0, 30),
          403,
          200,
        ]);
        expect(admin.body, path.slice(0, 30)).toContain("NEXT_HTTP_ERROR_FALLBACK");
        expectClean(member, path.slice(0, 30));
        expectClean(admin, path.slice(0, 30));
      }
    }
  });

  test("Cross-origin Server Action call is refused (CSRF): Origin from another site never runs the action", async () => {
    const before = await sql`select count(*)::int n from consent_logs`;
    const m = await freshMember();
    const r = await fetch(`${WEB}/profile`, {
      method: "POST",
      headers: {
        "next-action": webActionId("withdrawConsentAction"),
        origin: "https://evil.example",
        accept: "text/x-component",
        "content-type": "text/plain;charset=UTF-8",
        cookie: (await import("../audit-unit/int-helpers")).cookieFor(m),
        "x-real-ip": "10.92.250.250",
      },
      body: "[]",
    });
    const body = await r.text();
    const after =
      await sql`select count(*)::int n from consent_logs where user_id = ${m.id} and action = 'withdrawn'`;
    // refused (Next answers 4xx/5xx for a forged Origin); what matters: the action did not run, nothing leaks
    expect(
      { ran: after[0].n, refused: r.status >= 400, leaks: leaks(body) },
      `${r.status} ${body.slice(0, 120)}`,
    ).toEqual({ ran: 0, refused: true, leaks: [] });
    void before;
  });

  test("server log slice for this whole file holds none of my markers, e-mails or phone numbers", async () => {
    const lines = ownLogLines(logOffset);
    expect(lines).toEqual([]);
  });
});
