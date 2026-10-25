import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { idForEmail } from "../e2e/support/ids.mjs";
import {
  ADMIN,
  Jar,
  SEED,
  SVC,
  TURNSTILE_OK,
  U,
  WEB,
  actionResult,
  bookBody,
  callJsonAction,
  freshMember,
  req,
  slotsFor,
  sql,
  todayPlus,
  webActionId,
  whoOf,
} from "../audit-unit/int-helpers";

// Security audit (tester `int`), parts 2 and 4: the member lifecycle driven through the real
// endpoints (sign-up action -> mock Supabase -> /auth/confirm -> profile/consent actions ->
// /api/book -> caps), and legacy guest bookings (patient_id null). Local stack only.

const MOCK = "http://localhost:54329";
const randomMobile = () =>
  `+91${6 + Math.floor(Math.random() * 4)}${String(Math.floor(Math.random() * 1e9)).padStart(9, "0")}`;

async function pickSlots(dayOffset: number, n = 2) {
  const date = todayPlus(dayOffset);
  const all = await slotsFor(date);
  // random picks so parallel runs / earlier runs rarely collide; a collision shows up as 409
  const picks = [...all].sort(() => Math.random() - 0.5).slice(0, n);
  return { date, picks };
}

test.describe("member lifecycle", () => {
  test.describe.configure({ mode: "serial" });

  const stamp = randomUUID().slice(0, 8);
  const email = `login-ok-int-life-${stamp}@audit.test`;
  const id = idForEmail(email);
  const phone = randomMobile();
  const fullName = "Audit Lifecycle";
  const jar = new Jar();
  let reference = "";
  const key = randomUUID();
  let first: { date: string; start: string };
  let second: { date: string; start: string };

  test("1 sign up: no account rows are written, the answer is 'check your email'", async () => {
    const r = await callJsonAction(
      WEB,
      "/signup",
      webActionId("signUpAction"),
      [
        {
          fullName,
          email,
          phone,
          password: "a-strong-password1",
          turnstileToken: TURNSTILE_OK,
          website: "",
        },
        "/book",
      ],
      null,
    );
    expect(actionResult(r.body)).toMatchObject({ ok: true, checkEmail: true });
    const seen = await (
      await fetch(`${MOCK}/__signup-seen?email=${encodeURIComponent(email)}`)
    ).json();
    expect(seen.seen).toBe(true);
    expect(await sql`select 1 from profiles where id = ${id}`).toHaveLength(0);
    expect(await sql`select 1 from consent_logs where user_id = ${id}`).toHaveLength(0);
  });

  test("2 unconfirmed session: POST /api/book is 401 and writes nothing", async () => {
    const { date, picks } = await pickSlots(6, 2);
    first = { date, start: picks[0].starts_at };
    second = { date, start: picks[1].starts_at };
    const unconfirmed = { id, email, confirmed: false };
    const r = await req(WEB, "/api/book", {
      who: unconfirmed,
      method: "POST",
      json: bookBody({ starts_at: first.start }, date),
    });
    expect(r.status).toBe(401);
    expect(JSON.parse(r.body).code).toBe("unauthorized");
    expect(await sql`select 1 from bookings where patient_id = ${id}`).toHaveLength(0);
    expect(await sql`select 1 from profiles where id = ${id}`).toHaveLength(0);
  });

  test("3 confirm via the email link: signed in, consent recorded from the sign-up, profile usable", async () => {
    const r = await req(
      WEB,
      `/auth/confirm?${new URLSearchParams({ token_hash: `valid:${id}:${email}`, type: "signup", next: "/book" })}`,
    );
    expect(r.status).toBe(307);
    jar.absorb(r);
    expect(r.location).toBe("/book");
    const [p] = await sql`select full_name, phone, role from profiles where id = ${id}`;
    expect(p).toMatchObject({ full_name: fullName, phone, role: "patient" });
    const c = await sql`select action, source from consent_logs where user_id = ${id} order by id`;
    expect(c.map((x) => `${x.action}:${x.source}`)).toEqual(["granted:signup"]);
    expect((await req(WEB, "/api/me", { who: jar.auth })).status).toBe(200);
  });

  test("4 incomplete profile (name missing; a missing phone would self-heal from sign-up metadata, see syncProfileFromAuth): booking is 403 profile_incomplete, /book sends to the complete step", async () => {
    await sql`update profiles set full_name = null where id = ${id}`;
    const r = await req(WEB, "/api/book", {
      who: jar.auth,
      method: "POST",
      json: bookBody({ starts_at: first.start }, first.date),
    });
    expect([r.status, JSON.parse(r.body).code]).toEqual([403, "profile_incomplete"]);
    const page = await req(WEB, "/book", { who: jar.auth });
    expect(page.location).toBe("/signup?complete=1&next=%2Fbook");
    expect(await sql`select 1 from bookings where patient_id = ${id}`).toHaveLength(0);
  });

  test("5 complete the profile (real action): details saved, consent row source complete_profile", async () => {
    const bad = await callJsonAction(
      WEB,
      "/signup?complete=1",
      webActionId("completeProfileAction"),
      [{ fullName, phone, consent: "true" }, "/book"],
      jar.auth,
    );
    expect(actionResult(bad.body)?.ok).toBe(false); // string "true" is not consent
    const r = await callJsonAction(
      WEB,
      "/signup?complete=1",
      webActionId("completeProfileAction"),
      [{ fullName, phone, consent: true }, "/book"],
      jar.auth,
    );
    expect(r.headers.get("x-action-redirect")).toMatch(/\/book/);
    const [p] = await sql`select phone from profiles where id = ${id}`;
    expect(p.phone).toBe(phone);
    const c = await sql`select action, source from consent_logs where user_id = ${id} order by id`;
    expect(c.at(-1)).toMatchObject({ action: "granted", source: "complete_profile" });
  });

  test("6 withdraw consent (real action): booking and contact are 403 consent_required, /profile still opens", async () => {
    const w = await callJsonAction(
      WEB,
      "/profile",
      webActionId("withdrawConsentAction"),
      [],
      jar.auth,
    );
    expect(actionResult(w.body)).toMatchObject({ ok: true });
    const r = await req(WEB, "/api/book", {
      who: jar.auth,
      method: "POST",
      json: bookBody({ starts_at: first.start }, first.date),
    });
    expect([r.status, JSON.parse(r.body).code]).toEqual([403, "consent_required"]);
    const contact = await req(WEB, "/api/contact", {
      who: jar.auth,
      method: "POST",
      json: {
        fullName,
        email,
        subject: "General Inquiry",
        message: "Lifecycle check after consent withdrawal.",
        turnstileToken: TURNSTILE_OK,
      },
    });
    expect([contact.status, JSON.parse(contact.body).code]).toEqual([403, "consent_required"]);
    expect((await req(WEB, "/profile", { who: jar.auth })).status).toBe(200);
    const [p] = await sql`select terms_accepted_at from profiles where id = ${id}`;
    expect(p.terms_accepted_at).toBeNull();
    // append-only: the earlier grants are still there
    expect((await sql`select count(*)::int n from consent_logs where user_id = ${id}`)[0].n).toBe(
      3,
    );
  });

  test("7 re-consent (real action): only an explicit true counts, then booking works", async () => {
    const grant = webActionId("grantConsentAction");
    for (const bad of [{ consent: "true" }, { consent: 1 }, {}, null]) {
      const r = await callJsonAction(WEB, "/profile", grant, [bad], jar.auth);
      expect(actionResult(r.body)?.ok, JSON.stringify(bad)).toBe(false);
    }
    const ok = await callJsonAction(WEB, "/profile", grant, [{ consent: true }], jar.auth);
    expect(actionResult(ok.body)).toMatchObject({ ok: true });
    const [p] = await sql`select terms_accepted_at from profiles where id = ${id}`;
    expect(p.terms_accepted_at).not.toBeNull();
  });

  test("8 book: 201, the row takes name/phone/email/patient/price from the server, never from the body", async () => {
    const r = await req(WEB, "/api/book", {
      who: jar.auth,
      method: "POST",
      json: {
        ...bookBody({ starts_at: first.start }, first.date, {
          idempotencyKey: key,
          notes: "lifecycle note",
        }),
        // fields the server must ignore
        patientId: U.memberB.id,
        patientName: "Evil Name",
        patientPhone: "+911111111111",
        patientEmail: "evil@audit.test",
        pricePaise: 1,
        price_paise: 1,
        status: "completed",
        practitionerId: randomUUID(),
        serviceId: randomUUID(),
        endsAt: first.start,
      },
    });
    expect(r.status, r.body).toBe(201);
    const b = JSON.parse(r.body);
    reference = b.booking.reference;
    expect(Object.keys(b.booking).sort()).toEqual([
      "endsAt",
      "reference",
      "serviceName",
      "startsAt",
    ]);
    const [row] =
      await sql`select patient_id, patient_name, patient_phone, patient_email, price_paise, status, payment_mode,
      practitioner_id, service_id, consent_at, notes, idempotency_key, ends_at - starts_at as dur from bookings where reference = ${reference}`;
    expect(row).toMatchObject({
      patient_id: id,
      patient_name: fullName,
      patient_phone: phone,
      patient_email: email,
      price_paise: 50000,
      status: "confirmed",
      payment_mode: "pay_at_clinic",
      practitioner_id: SVC.practitionerId,
      service_id: SVC.serviceId,
      notes: "lifecycle note",
      idempotency_key: key,
    });
    expect(row.consent_at).not.toBeNull();
    expect(row.dur).toBe("00:30:00");
  });

  test("9 idempotent replay returns the same booking; reuse with another start or another member is 409 DUPLICATE_SUBMISSION", async () => {
    const same = await req(WEB, "/api/book", {
      who: jar.auth,
      method: "POST",
      json: bookBody({ starts_at: first.start }, first.date, { idempotencyKey: key }),
    });
    expect(JSON.parse(same.body).booking.reference).toBe(reference);
    const other = await req(WEB, "/api/book", {
      who: jar.auth,
      method: "POST",
      json: bookBody({ starts_at: second.start }, second.date, { idempotencyKey: key }),
    });
    expect([other.status, JSON.parse(other.body).code]).toEqual([409, "DUPLICATE_SUBMISSION"]);
    const thief = await req(WEB, "/api/book", {
      who: whoOf(U.memberA),
      method: "POST",
      json: bookBody({ starts_at: first.start }, first.date, { idempotencyKey: key }),
    });
    expect([thief.status, JSON.parse(thief.body).code]).toEqual([409, "DUPLICATE_SUBMISSION"]);
    expect(thief.body).not.toContain(reference);
    expect(await sql`select 1 from bookings where idempotency_key = ${key}`).toHaveLength(1);
  });

  test("10 two upcoming allowed, the third is 429 too_many_upcoming", async () => {
    const r2 = await req(WEB, "/api/book", {
      who: jar.auth,
      method: "POST",
      json: bookBody({ starts_at: second.start }, second.date),
    });
    expect(r2.status, r2.body).toBe(201);
    const { date, picks } = await pickSlots(7, 1);
    const r3 = await req(WEB, "/api/book", {
      who: jar.auth,
      method: "POST",
      json: bookBody(picks[0], date),
    });
    expect([r3.status, JSON.parse(r3.body).code]).toEqual([429, "too_many_upcoming"]);
    expect(await sql`select 1 from bookings where patient_id = ${id}`).toHaveLength(2);
  });

  test("11 the cap follows the account, not the phone number: a second account with the same phone is not blocked", async () => {
    const twin = await freshMember({ phone });
    const { date, picks } = await pickSlots(8, 1);
    const r = await req(WEB, "/api/book", {
      who: twin,
      method: "POST",
      json: bookBody(picks[0], date),
    });
    expect(r.status, r.body).toBe(201);
  });

  test("12 the member's /profile lists their own bookings and nobody else's", async () => {
    const mine = await req(WEB, "/profile", { who: jar.auth });
    expect(mine.status).toBe(200);
    // the page shows the service name per booking (not the reference); member A has no bookings
    expect(mine.body).toContain("Audit Service int");
    expect(mine.body).not.toContain(SEED.bookings.memberB.reference);
    const theirs = await req(WEB, "/profile", { who: whoOf(U.memberA) });
    expect(theirs.body).not.toContain("Audit Service int");
    expect(theirs.body).not.toContain(reference);
  });

  test("13 daily cap: 5 bookings (cancelled included) in 24 h => 429 too_many_today", async () => {
    const m = await freshMember();
    for (let i = 0; i < 5; i++) {
      const t = new Date(
        Math.floor((Date.now() + 81 * 86400000 + i * 3600_000 + Math.random() * 86400000) / 1000) *
          1000,
      );
      await sql`insert into bookings (patient_id, practitioner_id, service_id, starts_at, ends_at, consultation_type, status, price_paise,
        hold_expires_at, patient_name, patient_phone, patient_email, payment_mode, consent_at, cancelled_at)
        values (${m.id}, ${SVC.practitionerId}, ${SVC.serviceId}, ${t}, ${new Date(t.getTime() + 30000)}, 'in_person', 'cancelled', 50000, null,
        'Audit Fresh', ${m.phone}, ${m.email}, 'pay_at_clinic', now(), now())`;
    }
    const { date, picks } = await pickSlots(9, 1);
    const r = await req(WEB, "/api/book", {
      who: m,
      method: "POST",
      json: bookBody(picks[0], date),
    });
    expect([r.status, JSON.parse(r.body).code]).toEqual([429, "too_many_today"]);
  });

  test("14 date window: yesterday and day 61 are refused, a start on another day than `date` is refused", async () => {
    const { picks } = await pickSlots(10, 1);
    const m = await freshMember();
    const past = await req(WEB, "/api/book", {
      who: m,
      method: "POST",
      json: bookBody(picks[0], todayPlus(-1)),
    });
    const far = await req(WEB, "/api/book", {
      who: m,
      method: "POST",
      json: bookBody(picks[0], todayPlus(61)),
    });
    const mismatch = await req(WEB, "/api/book", {
      who: m,
      method: "POST",
      json: bookBody(picks[0], todayPlus(11)),
    });
    expect([past.status, far.status, mismatch.status]).toEqual([400, 400, 400]);
    expect(await sql`select 1 from bookings where patient_id = ${m.id}`).toHaveLength(0);
  });

  test("15 honeypot, missing consent and non-JSON bodies create nothing", async () => {
    const { date, picks } = await pickSlots(10, 1);
    const m = await freshMember();
    const hp = await req(WEB, "/api/book", {
      who: m,
      method: "POST",
      json: bookBody(picks[0], date, { website: "http://spam.test" }),
    });
    const noConsent = await req(WEB, "/api/book", {
      who: m,
      method: "POST",
      json: bookBody(picks[0], date, { consent: false }),
    });
    const text = await req(WEB, "/api/book", {
      who: m,
      method: "POST",
      body: "not json",
      headers: { "content-type": "text/plain" },
    });
    expect([hp.status, noConsent.status, text.status]).toEqual([200, 400, 400]);
    expect(await sql`select 1 from bookings where patient_id = ${m.id}`).toHaveLength(0);
  });
});

// ---------------------------------------------------------------------------------------------
test.describe("legacy guest bookings (patient_id null)", () => {
  const G = SEED.bookings.legacyGuest;
  const H = SEED.bookings.hostileStrings;

  test("the seeded guest booking is a real patient_id-null row (DB still permits it)", async () => {
    const [row] =
      await sql`select patient_id, patient_name, patient_phone, patient_email, notes, status from bookings where id = ${G.id}`;
    expect(row).toMatchObject({
      patient_id: null,
      patient_name: "Legacy Guest",
      patient_email: "legacy-guest@audit.test",
      notes: "legacy guest note",
      status: "confirmed",
    });
  });

  test("admin app shows it with its snapshot contact details", async () => {
    const r = await req(ADMIN, `/bookings/${G.id}`, { who: whoOf(U.admin) });
    expect(r.status).toBe(200);
    for (const text of [
      "Legacy Guest",
      G.reference,
      "legacy-guest@audit.test",
      "legacy guest note",
    ])
      expect(r.body).toContain(text);
  });

  test("web /admin shows it on its day, with the same details, and the admin list page includes it", async () => {
    const [{ d }] =
      await sql`select to_char(starts_at at time zone 'Asia/Kolkata','YYYY-MM-DD') d from bookings where id = ${G.id}`;
    const web = await req(WEB, `/admin?date=${d}`, { who: whoOf(U.admin) });
    expect(web.status).toBe(200);
    for (const text of ["Legacy Guest", G.reference]) expect(web.body).toContain(text);
    const list = await req(ADMIN, "/bookings", { who: whoOf(U.admin) });
    expect(list.status).toBe(200);
  });

  test("it never appears on any member's /profile, including the seeded members, the hostile-booking patient and a member who has the guest's phone", async () => {
    const [{ patient_phone }] = await sql`select patient_phone from bookings where id = ${G.id}`;
    const sameDigits = await freshMember({ phone: patient_phone, fullName: "Legacy Guest" }); // same name AND phone
    const subjects = [
      ...(
        ["incomplete", "noconsent", "memberA", "memberB", "spare1", "spare2", "admin"] as const
      ).map((k) => whoOf(U[k])),
      sameDigits,
    ];
    for (const s of subjects) {
      const r = await req(WEB, "/profile", { who: s });
      expect(r.status).toBe(200);
      for (const text of [G.reference, "legacy guest note", "legacy-guest@audit.test"]) {
        expect(r.body, `${s.email} must not see ${text}`).not.toContain(text);
      }
    }
  });

  test("member B's booking and legacy clinic notes never reach member A", async () => {
    const a = await req(WEB, "/profile", { who: whoOf(U.memberA) });
    const me = await req(WEB, "/api/me", { who: whoOf(U.memberA) });
    for (const body of [a.body, me.body]) {
      expect(body).not.toContain("member B private note");
      expect(body).not.toContain(SEED.bookings.memberB.reference);
      expect(body).not.toContain("CLINIC-ONLY NOTE");
    }
  });

  test("a guest-booking phone counts toward the cap of a member with that phone (documented behaviour), and reveals nothing about it", async () => {
    const [{ patient_phone }] = await sql`select patient_phone from bookings where id = ${G.id}`;
    const m = await freshMember({ phone: patient_phone });
    const date = todayPlus(12);
    const slots = await slotsFor(date);
    const r1 = await req(WEB, "/api/book", {
      who: m,
      method: "POST",
      json: bookBody(slots[Math.floor(Math.random() * slots.length)], date),
    });
    const r2 = await req(WEB, "/api/book", {
      who: m,
      method: "POST",
      json: bookBody(slots[Math.floor(Math.random() * slots.length)], date),
    });
    // the guest booking is 1 upcoming for this phone, so the 2nd own booking hits the cap of 2 (or r1/r2 lost a slot race)
    const codes = [r1, r2].map((r) => `${r.status} ${JSON.parse(r.body).code ?? ""}`.trim());
    expect(codes.filter((c) => c.startsWith("201")).length).toBeLessThanOrEqual(1);
    for (const r of [r1, r2]) {
      expect(r.body).not.toContain(G.reference);
      expect(r.body).not.toContain("Legacy Guest");
    }
  });

  test("hostile strings in a booking snapshot render inert in admin app, web /admin and the patient's /profile", async () => {
    const [{ d }] =
      await sql`select to_char(starts_at at time zone 'Asia/Kolkata','YYYY-MM-DD') d from bookings where id = ${H.id}`;
    const pages = [
      await req(ADMIN, `/bookings/${H.id}`, { who: whoOf(U.admin) }),
      await req(WEB, `/admin?date=${d}`, { who: whoOf(U.admin) }),
      await req(WEB, "/profile", { who: whoOf(U.spare2) }),
    ];
    for (const p of pages) {
      expect(p.status).toBe(200);
      expect(p.body).not.toMatch(/<img src=x onerror|<svg onload|<script>alert\(1\)<\/script>/);
    }
    // sanity: the hostile text itself IS shown (escaped), so the check above is not vacuous
    expect(pages[0].body).toMatch(/onerror=alert\(1\)|onerror&#x3D;alert/);
  });
});

test.describe("profile vs booking validation agree", () => {
  test("a phone the profile form accepts must be one POST /api/book accepts (else the member is locked out with no way to fix it)", async () => {
    const m = await freshMember({ fullName: "Long Phone", phone: "+919200000777" });
    const longPhone = "+123456789012345678"; // matches phonePattern (+, 1 digit, then 17 digits) but is 19 chars; bookings_patient_phone_check allows 10-16
    const saved = await callJsonAction(
      WEB,
      "/profile",
      webActionId("updateProfileDetailsAction"),
      [{ fullName: "Long Phone", phone: longPhone }],
      m,
    );
    const accepted = actionResult(saved.body)?.ok === true;
    const date = todayPlus(16);
    const slots = await slotsFor(date);
    const r = await req(WEB, "/api/book", {
      who: m,
      method: "POST",
      json: bookBody(slots[Math.floor(Math.random() * slots.length)], date),
    });
    const bookPage = await req(WEB, "/book", { who: m });
    // either the save is refused, or the booking works; "saved but can never book, /book still shows the form" is the bug
    expect(
      { saved: accepted, bookStatus: r.status, bookRedirect: bookPage.location },
      "saved phone locks the member out of booking",
    ).not.toEqual({
      saved: true,
      bookStatus: 403,
      bookRedirect: null,
    });
  });
});
