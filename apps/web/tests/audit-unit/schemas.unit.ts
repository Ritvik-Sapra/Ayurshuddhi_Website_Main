import { LIMITS } from "@ayurshuddhi/shared/schemas/limits";
import { test, expect } from "@playwright/test";
import { CONTACT_SUBJECTS } from "@ayurshuddhi/shared/constants";
import { signInSchema } from "@ayurshuddhi/shared/schemas/signin";
import { signUpSchema } from "@ayurshuddhi/shared/schemas/signup";
import { completeProfileSchema } from "@ayurshuddhi/shared/schemas/completeProfile";
import { profileDetailsSchema } from "@ayurshuddhi/shared/schemas/profileDetails";
import { contactSchema } from "@ayurshuddhi/shared/schemas/contact";
import {
  bookingFieldsSchema,
  bookingRequestSchema,
} from "@ayurshuddhi/shared/schemas/bookingRequest";
import {
  availabilityDaysQuerySchema,
  availabilityQuerySchema,
} from "@ayurshuddhi/shared/schemas/availability";
import { consentField, grantConsentSchema } from "@ayurshuddhi/shared/schemas/consent";
import {
  forgotPasswordSchema,
  passwordSchema,
  resetPasswordSchema,
} from "@ayurshuddhi/shared/schemas/password";
import { resendConfirmationSchema } from "@ayurshuddhi/shared/schemas/resendConfirmation";
import {
  INDIAN_MOBILE,
  normaliseIndianMobile,
  phonePattern,
} from "@ayurshuddhi/shared/schemas/phone";
import { botCheckMissing, turnstileTokenField } from "@ayurshuddhi/shared/schemas/turnstile";
import { ADMIN_BOOKING_OUTCOMES } from "@ayurshuddhi/shared/schemas/adminBooking";
import { addDays, clinicToday } from "@ayurshuddhi/shared/dates";

const TOKEN = "XXXX.DUMMY.TOKEN.XXXX";
const UUID = "3f0c1d2e-4b5a-4c6d-8e7f-0a1b2c3d4e5f";
const ok = (s: { safeParse: (v: unknown) => { success: boolean } }, v: unknown) =>
  s.safeParse(v).success;
const today = clinicToday();
const future = (n: number) => addDays(today, n);
const iso = (date: string) => `${date}T10:00:00.000Z`;

const validBooking = () => ({
  serviceSlug: "abhyanga",
  date: future(1),
  startsAt: iso(future(1)),
  consent: true,
  turnstileToken: TOKEN,
  idempotencyKey: UUID,
});

test.describe("turnstile token field", () => {
  test("bounds", () => {
    expect(ok(turnstileTokenField, "a")).toBe(true);
    expect(ok(turnstileTokenField, "a".repeat(2048))).toBe(true);
    expect(ok(turnstileTokenField, "a".repeat(2049))).toBe(false);
    expect(ok(turnstileTokenField, "")).toBe(false);
    for (const v of [null, undefined, 1, {}, [], ["a"]])
      expect(ok(turnstileTokenField, v)).toBe(false);
  });
  test("whitespace-only token passes validation and would be sent to siteverify (cost only)", () => {
    expect(ok(turnstileTokenField, " ")).toBe(true);
  });
  test("botCheckMissing flags only the turnstileToken path", () => {
    const r = signInSchema.safeParse({ email: "a@b.co", password: "x" });
    expect(!r.success && botCheckMissing(r.error)).toBe(true);
    const r2 = signInSchema.safeParse({ email: "nope", password: "x", turnstileToken: TOKEN });
    expect(!r2.success && botCheckMissing(r2.error)).toBe(false);
  });
});

test.describe("signInSchema", () => {
  const base = { email: "a@b.co", password: "x", turnstileToken: TOKEN };
  test("trims email, bounds", () => {
    expect(signInSchema.parse({ ...base, email: "  a@b.co  " }).email).toBe("a@b.co");
    expect(ok(signInSchema, { ...base, email: "" })).toBe(false);
    expect(ok(signInSchema, { ...base, email: "   " })).toBe(false);
    expect(ok(signInSchema, { ...base, email: `${"a".repeat(190)}@b.co` })).toBe(true);
    expect(ok(signInSchema, { ...base, email: `${"a".repeat(196)}@b.co` })).toBe(false);
    expect(ok(signInSchema, { ...base, password: "" })).toBe(false);
    expect(ok(signInSchema, { ...base, password: "p".repeat(200) })).toBe(true);
    expect(ok(signInSchema, { ...base, password: "p".repeat(201) })).toBe(false);
  });
  test("password is not trimmed", () => {
    expect(signInSchema.parse({ ...base, password: "  x  " }).password).toBe("  x  ");
  });
  test("type confusion", () => {
    for (const v of [
      null,
      undefined,
      "str",
      1,
      [],
      { ...base, email: ["a@b.co"] },
      { ...base, password: 1 },
    ])
      expect(ok(signInSchema, v)).toBe(false);
  });
  test("hostile emails rejected", () => {
    for (const e of [
      "a@b",
      "a b@c.co",
      "a@b.co\nBcc: x@y.co",
      "<script>@b.co",
      "a@@b.co",
      "@b.co",
      "a@",
      "a@b..co",
      ".a@b.co",
      "a@-b.co",
      "‮a@b.co",
      "a\u0000@b.co",
      "a@b.co​",
      "аpple@exаmple.co",
      "a@b.co,c@d.co",
      "a@b.co;c@d.co",
      '"a b"@c.co',
      "a@[127.0.0.1]",
    ])
      expect(ok(signInSchema, { ...base, email: e }), JSON.stringify(e)).toBe(false);
  });
});

test.describe("password rules", () => {
  test("length: 10..72 chars and <=72 BYTES, never trimmed (letter + number required)", () => {
    expect(ok(passwordSchema, `${"a".repeat(8)}1`)).toBe(false);
    expect(ok(passwordSchema, `${"a".repeat(9)}1`)).toBe(true);
    expect(ok(passwordSchema, `${"a".repeat(71)}1`)).toBe(true);
    expect(ok(passwordSchema, `${"a".repeat(72)}1`)).toBe(false);
    expect(ok(passwordSchema, `${"ह".repeat(23)}1`)).toBe(true); // 70 bytes
    expect(ok(passwordSchema, `${"ह".repeat(24)}1`)).toBe(false); // 73 bytes
    expect(ok(passwordSchema, `${"\u{1F600}".repeat(17)}a1`)).toBe(true); // 70 bytes
    expect(ok(passwordSchema, `${"\u{1F600}".repeat(19)}a1`)).toBe(false);
    expect(ok(passwordSchema, "  spaced out 1  ")).toBe(true); // spaces are part of the password (no trim)
  });
  test("a letter and a number are required; nothing else is", () => {
    expect(ok(passwordSchema, "aaaaaaaaaa")).toBe(false);
    expect(ok(passwordSchema, "1234567890")).toBe(false);
    expect(ok(passwordSchema, "password12")).toBe(true);
    expect(ok(passwordSchema, "password12!")).toBe(true);
  });
  test("lone surrogate: Intl encoder replaces with 3 bytes, still bounded", () => {
    expect(ok(passwordSchema, `${"\ud800".repeat(23)}a1`)).toBe(true);
    expect(ok(passwordSchema, `${"\ud800".repeat(25)}a1`)).toBe(false);
  });
  test("NUL / control chars are accepted in a password", () => {
    expect(ok(passwordSchema, "pass\u0000word123")).toBe(true);
  });
  test("reset: mismatch and confirm required", () => {
    expect(
      ok(resetPasswordSchema, { password: "a".repeat(9) + "1", confirmPassword: "a".repeat(10) }),
    ).toBe(true);
    expect(
      ok(resetPasswordSchema, { password: "a".repeat(9) + "1", confirmPassword: "a".repeat(11) }),
    ).toBe(false);
    expect(ok(resetPasswordSchema, { password: "a".repeat(9) + "1", confirmPassword: "" })).toBe(
      false,
    );
    expect(ok(resetPasswordSchema, { password: "a".repeat(10) })).toBe(false);
  });
  test("forgot / resend share the email + token shape", () => {
    for (const s of [forgotPasswordSchema, resendConfirmationSchema]) {
      expect(ok(s, { email: " a@b.co ", turnstileToken: TOKEN })).toBe(true);
      expect(ok(s, { email: "a@b.co" })).toBe(false);
      expect(ok(s, { email: "", turnstileToken: TOKEN })).toBe(false);
      expect(ok(s, { email: "a@b.co", turnstileToken: "" })).toBe(false);
    }
    expect(resendConfirmationSchema).toBe(forgotPasswordSchema);
  });
});

test.describe("phone", () => {
  test("normaliseIndianMobile accepts/rejects", () => {
    // One canonical form: every spelling of the number (trunk 0, 91, +91, 0091, 0 after the code) gives the same value.
    for (const v of [
      "9876543210",
      "09876543210",
      "919876543210",
      "+919876543210",
      "0091 9876543210",
      "+91 98765 43210",
      "+91-9876543210",
      "+91 0 9876543210",
      " 9876543210 ",
      "98765-43210",
      "6000000000",
      "+91 9 8 7 6 5 4 3 2 1 0",
    ])
      expect(normaliseIndianMobile(v), v).toBe(
        v.includes("6000000000") ? "+916000000000" : "+919876543210",
      );
    // A mobile that merely starts with 91 is still a plain 10-digit number.
    expect(normaliseIndianMobile("9123456789")).toBe("+919123456789");
    for (const v of [
      "",
      " ",
      "5876543210",
      "0876543210",
      "987654321",
      "98765432101",
      "+919876543210 1",
      "+9198765432",
      "+1 9876543210",
      "91 0876543210",
      "000919876543210",
      "++919876543210",
      "+91+919876543210",
      "٩٨٧٦٥٤٣٢١٠" /* arabic-indic digits */,
      "９８７６５４３２１０" /* fullwidth */,
      "9876543210\u0000",
    ])
      expect(normaliseIndianMobile(v), JSON.stringify(v)).toBeNull();
  });
  test("normaliseIndianMobile output is always clean; embedded whitespace is tolerated then removed", () => {
    expect(normaliseIndianMobile("98765\n43210")).toBe("+919876543210");
    expect(normaliseIndianMobile("98765\u00a043210")).toBe("+919876543210");
  });
  test("INDIAN_MOBILE strict", () => {
    expect(INDIAN_MOBILE.test("+919876543210")).toBe(true);
    expect(INDIAN_MOBILE.test("+919876543210\n")).toBe(false);
  });
  test("phonePattern boundaries", () => {
    // Now 10 to 15 digits (the contact form's loose check; profiles use indianMobileSchema).
    expect(phonePattern.test("123456789")).toBe(false); // 9
    expect(phonePattern.test("1234567890")).toBe(true); // 10
    expect(phonePattern.test("1".repeat(15))).toBe(true);
    expect(phonePattern.test("1".repeat(16))).toBe(false);
    expect(phonePattern.test("+" + "1".repeat(15))).toBe(true);
    expect(phonePattern.test("++911234567890")).toBe(false);
    expect(phonePattern.test("98765abc10")).toBe(false);
    expect(phonePattern.test("९८७६५४३२१०")).toBe(false); // Devanagari digits
    expect(phonePattern.test("<script>1")).toBe(false);
  });
  test("[FINDING] phonePattern requires only ONE digit (rest may be spaces/dashes)", () => {
    expect(phonePattern.test("1-------")).toBe(false);
    expect(phonePattern.test("1        ")).toBe(false);
  });
  test("[FINDING] phonePattern lets control/unicode whitespace inside the number", () => {
    expect(phonePattern.test("98765\n43210")).toBe(false);
    expect(phonePattern.test("98765\t43210")).toBe(false);
    expect(phonePattern.test("98765 43210")).toBe(false);
    expect(phonePattern.test("98765 43210")).toBe(false);
  });
  test("[FINDING] 8-9 char and 17+ char numbers pass the schema but violate the DB 10-16 CHECK (member then stuck at profile_incomplete)", () => {
    expect(phonePattern.test("12345678")).toBe(false);
    expect(phonePattern.test("123456789012345678")).toBe(false);
  });
});

test.describe("completeProfile / profileDetails", () => {
  const base = { fullName: "Asha Rao", phone: "9876543210", consent: true };
  test("name bounds + trim", () => {
    expect(completeProfileSchema.parse({ ...base, fullName: "  Asha  " }).fullName).toBe("Asha");
    expect(ok(completeProfileSchema, { ...base, fullName: "A" })).toBe(false);
    expect(ok(completeProfileSchema, { ...base, fullName: " A " })).toBe(false);
    expect(ok(completeProfileSchema, { ...base, fullName: "Ab" })).toBe(true);
    expect(ok(completeProfileSchema, { ...base, fullName: "a".repeat(100) })).toBe(true);
    expect(ok(completeProfileSchema, { ...base, fullName: "a".repeat(101) })).toBe(false);
    expect(ok(completeProfileSchema, { ...base, fullName: "" })).toBe(false);
  });
  test("consent only literal true", () => {
    for (const c of [false, "true", "on", 1, "1", null, undefined, [], {}])
      expect(ok(completeProfileSchema, { ...base, consent: c }), String(c)).toBe(false);
    expect(ok(consentField, true)).toBe(true);
    expect(ok(grantConsentSchema, {})).toBe(false);
  });
  test("profileDetails picks name+phone only and strips extras", () => {
    const out = profileDetailsSchema.parse({ ...base, role: "admin", email: "x@y.co" });
    expect(Object.keys(out).sort()).toEqual(["fullName", "phone"]);
  });
  test("[FINDING] zero-width / invisible-only names pass min(2) (trim does not strip U+200B/U+2800/U+3164)", () => {
    for (const n of ["​​", "⠀⠀", "ㅤㅤ", "‍‍", "﻿﻿"])
      expect(ok(completeProfileSchema, { ...base, fullName: n }), JSON.stringify(n)).toBe(false);
  });
  test("[FINDING] control chars / bidi overrides / NUL accepted in fullName", () => {
    for (const n of ["Asha‮Rao", "Asha\u0000Rao", "Asha\nRao", "Asha Rao", "Asha\u0007Rao"])
      expect(ok(completeProfileSchema, { ...base, fullName: n }), JSON.stringify(n)).toBe(false);
  });
  test("names are normalised to NFC; combining marks alone are not visible characters", () => {
    const nfd = "e\u0301e\u0301"; // 4 UTF-16 units, 2 graphemes
    expect(completeProfileSchema.parse({ ...base, fullName: nfd }).fullName).toBe(
      nfd.normalize("NFC"),
    );
    expect(completeProfileSchema.parse({ ...base, fullName: nfd }).fullName).toHaveLength(2);
    expect(ok(completeProfileSchema, { ...base, fullName: "\u0301".repeat(2) })).toBe(false); // marks only
  });
  test("phone is parsed to +91XXXXXXXXXX; anything that is not an Indian mobile is refused", () => {
    for (const phone of [
      "9876543210",
      "09876543210",
      "+91 98765 43210",
      "919876543210",
      "0091-98765-43210",
    ])
      expect(completeProfileSchema.parse({ ...base, phone }).phone, phone).toBe("+919876543210");
    expect(profileDetailsSchema.parse({ ...base, phone: "98765 43210" }).phone).toBe(
      "+919876543210",
    );
    expect(
      signUpSchema.parse({
        fullName: "Asha Rao",
        phone: "09876543210",
        email: "a@b.co",
        password: "a".repeat(9) + "1",
        turnstileToken: TOKEN,
      }).phone,
    ).toBe("+919876543210");
    for (const phone of ["12345678", "+1 415 555 2671", "5876543210", "98765", "abcdefghij", ""])
      expect(ok(completeProfileSchema, { ...base, phone }), phone).toBe(false);
  });
  test("safe text: names reject NUL, control, format and separator characters and need 2 visible characters", () => {
    for (const n of [
      "As\u0000ha",
      "Asha\u200bRao",
      "Asha\u2028Rao",
      "Asha\u2029Rao",
      "Asha\u202eRao",
      "Asha\ufeffRao",
      "Asha\tRao",
      "Asha\u0085Rao",
      "A\u3164",
      "A\u2800",
      "A\u200d",
    ])
      expect(ok(completeProfileSchema, { ...base, fullName: n }), JSON.stringify(n)).toBe(false);
  });
  test("type confusion", () => {
    for (const v of [
      { ...base, fullName: ["Asha Rao"] },
      { ...base, phone: 9876543210 },
      null,
      "x",
    ])
      expect(ok(completeProfileSchema, v)).toBe(false);
  });
});

test.describe("signUpSchema", () => {
  const base = {
    fullName: "Asha Rao",
    phone: "9876543210",
    email: "a@b.co",
    password: "a".repeat(9) + "1",
    turnstileToken: TOKEN,
  };
  test("valid, consent not required, role/extra keys stripped", () => {
    const out = signUpSchema.parse({ ...base, role: "admin", is_admin: true });
    expect("role" in out).toBe(false);
    expect("consent" in out).toBe(false);
  });
  test("email NOT trimmed here (padded email is rejected, not normalised)", () => {
    expect(ok(signUpSchema, { ...base, email: " a@b.co" })).toBe(false);
    expect(ok(signUpSchema, { ...base, email: "A@B.CO" })).toBe(true); // case preserved; Supabase lowercases
    expect(ok(signUpSchema, { ...base, email: `${"a".repeat(190)}@b.co` })).toBe(true);
    expect(ok(signUpSchema, { ...base, email: `${"a".repeat(196)}@b.co` })).toBe(false);
  });
  test("honeypot website: max 200 here, the handler must check emptiness", () => {
    expect(ok(signUpSchema, { ...base, website: "" })).toBe(true);
    expect(signUpSchema.parse({ ...base, website: "http://spam" }).website).toBe("http://spam");
    expect(ok(signUpSchema, { ...base, website: "x".repeat(201) })).toBe(false);
  });
  test("missing token fails with botCheckMissing", () => {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars -- dropped on purpose: the schema must reject its absence
    const { turnstileToken: _t, ...rest } = base;
    const r = signUpSchema.safeParse(rest);
    expect(!r.success && botCheckMissing(r.error)).toBe(true);
  });
});

test.describe("contactSchema", () => {
  const base = {
    fullName: "Asha Rao",
    email: "a@b.co",
    subject: CONTACT_SUBJECTS[0],
    message: "Hello there!",
    turnstileToken: TOKEN,
  };
  test("bounds", () => {
    expect(ok(contactSchema, base)).toBe(true);
    expect(ok(contactSchema, { ...base, message: "123456789" })).toBe(false);
    expect(ok(contactSchema, { ...base, message: "1234567890" })).toBe(true);
    expect(ok(contactSchema, { ...base, message: "         123456789   " })).toBe(false); // trim before min
    expect(ok(contactSchema, { ...base, message: "a".repeat(2000) })).toBe(true);
    expect(ok(contactSchema, { ...base, message: "a".repeat(2001) })).toBe(false);
    expect(ok(contactSchema, { ...base, email: `${"a".repeat(194)}@b.co` })).toBe(true);
    expect(ok(contactSchema, { ...base, email: `${"a".repeat(196)}@b.co` })).toBe(false);
  });
  test("raw (untrimmed) email with trailing newline is rejected by signup/contact", () => {
    expect(ok(contactSchema, { ...base, email: "a@b.co\n" })).toBe(false);
    expect(
      ok(signUpSchema, {
        fullName: "As",
        phone: "9876543210",
        password: "a".repeat(9) + "1",
        turnstileToken: TOKEN,
        email: "a@b.co\n",
      }),
    ).toBe(false);
  });
  test("subject is an enum", () => {
    for (const s of [
      "",
      "general inquiry",
      "General Inquiry ",
      "Other\n",
      "__proto__",
      "constructor",
      0,
      null,
      ["Other"],
    ])
      expect(ok(contactSchema, { ...base, subject: s }), JSON.stringify(s)).toBe(false);
    for (const s of CONTACT_SUBJECTS) expect(ok(contactSchema, { ...base, subject: s })).toBe(true);
  });
  test("phone optional; empty/whitespace allowed; invalid rejected", () => {
    expect(ok(contactSchema, { ...base, phone: "" })).toBe(true);
    expect(ok(contactSchema, { ...base, phone: "   " })).toBe(true);
    expect(ok(contactSchema, { ...base, phone: "abc" })).toBe(false);
    expect(ok(contactSchema, { ...base, phone: "9876543210" })).toBe(true);
  });
  test("honeypot: any content rejected (max 0)", () => {
    expect(ok(contactSchema, { ...base, website: "" })).toBe(true);
    expect(ok(contactSchema, { ...base, website: "x" })).toBe(false);
  });
  test("hostile message accepted verbatim (it is stored, never rendered unescaped; see taint trace)", () => {
    const m = contactSchema.parse({
      ...base,
      message: "<script>alert(1)</script>'; DROP TABLE x;--",
    });
    expect(m.message).toContain("<script>");
  });
  test("[FINDING] NUL in message/name passes Zod; Postgres text rejects U+0000 (22021)", () => {
    expect(ok(contactSchema, { ...base, message: "hello\u0000 world!!" })).toBe(false);
    expect(ok(contactSchema, { ...base, fullName: "As\u0000ha" })).toBe(false);
  });
});

test.describe("bookingRequest", () => {
  test("valid baseline; extras (name/phone/email/patientId/status/price) stripped", () => {
    const out = bookingRequestSchema.parse({
      ...validBooking(),
      patientName: "x",
      phone: "1",
      email: "e@e.co",
      patientId: UUID,
      status: "completed",
      pricePaise: 1,
      practitionerId: UUID,
    });
    for (const k of [
      "patientName",
      "phone",
      "email",
      "patientId",
      "status",
      "pricePaise",
      "practitionerId",
    ])
      expect(k in out).toBe(false);
  });
  test("date window edges (clinic days)", () => {
    expect(ok(bookingFieldsSchema, { ...validBooking(), date: today })).toBe(true);
    expect(ok(bookingFieldsSchema, { ...validBooking(), date: future(-1) })).toBe(false);
    expect(ok(bookingFieldsSchema, { ...validBooking(), date: future(60) })).toBe(true);
    expect(ok(bookingFieldsSchema, { ...validBooking(), date: future(61) })).toBe(false);
    for (const d of [
      "2026-02-30",
      "2026-13-01",
      "20261024",
      "2026-1-1",
      "",
      " 2026-10-24",
      "2026-10-24 ",
      "2026-10-24\n",
      "+002026-10-24",
      "9999-12-31",
      "0000-01-01",
    ])
      expect(ok(bookingFieldsSchema, { ...validBooking(), date: d }), d).toBe(false);
  });
  test("slug regex", () => {
    expect(ok(bookingFieldsSchema, { ...validBooking(), serviceSlug: "a".repeat(100) })).toBe(true);
    expect(ok(bookingFieldsSchema, { ...validBooking(), serviceSlug: "a".repeat(101) })).toBe(
      false,
    );
    for (const s of [
      "",
      "A",
      "a b",
      "a--b",
      "-a",
      "a-",
      "a_b",
      "a/b",
      "../x",
      "a\n",
      "a%20b",
      "a'b",
      "аbc",
      "a​",
      "__proto__",
    ])
      expect(
        ok(bookingFieldsSchema, { ...validBooking(), serviceSlug: s }),
        JSON.stringify(s),
      ).toBe(false);
  });
  test("startsAt must be UTC ISO ('Z'); offsets/loose forms rejected", () => {
    for (const s of [
      "2026-10-24T10:00:00+05:30",
      "2026-10-24 10:00:00Z",
      "2026-10-24",
      "10:00",
      "",
      " 2026-10-24T10:00:00Z",
      "2026-10-24T10:00:00Z\n",
      "2026-10-24T25:00:00Z",
      "2026-10-24T10:00:00",
      "garbage",
    ])
      expect(ok(bookingFieldsSchema, { ...validBooking(), startsAt: s }), JSON.stringify(s)).toBe(
        false,
      );
    expect(ok(bookingFieldsSchema, { ...validBooking(), startsAt: "2026-10-24T10:00:00Z" })).toBe(
      true,
    );
    expect(
      ok(bookingFieldsSchema, { ...validBooking(), startsAt: "2026-10-24T10:00:00.123456789Z" }),
    ).toBe(true);
  });
  test("notes: trimmed, 500 max after trim, empty -> undefined", () => {
    expect(bookingFieldsSchema.parse({ ...validBooking(), notes: "   " }).notes).toBeUndefined();
    expect(bookingFieldsSchema.parse({ ...validBooking(), notes: " hi " }).notes).toBe("hi");
    expect(ok(bookingFieldsSchema, { ...validBooking(), notes: "a".repeat(LIMITS.NOTES) })).toBe(
      true,
    );
    expect(
      ok(bookingFieldsSchema, { ...validBooking(), notes: "a".repeat(LIMITS.NOTES + 1) }),
    ).toBe(false);
    expect(ok(bookingFieldsSchema, { ...validBooking(), notes: " ".repeat(600) + "a" })).toBe(true); // trimmed first
    expect(ok(bookingFieldsSchema, { ...validBooking(), notes: ["a"] })).toBe(false);
  });
  test("[FINDING] NUL in notes passes Zod (Postgres rejects 0x00 -> 500 'Something went wrong')", () => {
    expect(ok(bookingFieldsSchema, { ...validBooking(), notes: "a\u0000b" })).toBe(false);
  });
  test("consent: only literal true", () => {
    for (const c of [false, "true", 1, "on", null, undefined])
      expect(ok(bookingFieldsSchema, { ...validBooking(), consent: c }), String(c)).toBe(false);
  });
  test("idempotencyKey: uuid only; token bounds; honeypot", () => {
    for (const k of [
      "",
      "x",
      UUID + "\n",
      " " + UUID,
      UUID.toUpperCase() + "x",
      "{" + UUID + "}",
      undefined,
      1,
    ])
      expect(ok(bookingRequestSchema, { ...validBooking(), idempotencyKey: k }), String(k)).toBe(
        false,
      );
    expect(ok(bookingRequestSchema, { ...validBooking(), turnstileToken: "" })).toBe(false);
    expect(ok(bookingRequestSchema, { ...validBooking(), turnstileToken: "a".repeat(2049) })).toBe(
      false,
    );
    expect(ok(bookingRequestSchema, { ...validBooking(), website: "x".repeat(200) })).toBe(true);
    expect(ok(bookingRequestSchema, { ...validBooking(), website: "x".repeat(201) })).toBe(false);
  });
  test("idempotencyKey: nil / max UUID are accepted (client-chosen key space)", () => {
    expect(
      ok(bookingRequestSchema, {
        ...validBooking(),
        idempotencyKey: "00000000-0000-0000-0000-000000000000",
      }),
    ).toBe(true);
  });
  test("prototype-pollution style keys do not pollute", () => {
    const body = JSON.parse(`{"__proto__":{"polluted":1},"constructor":{"prototype":{"p2":1}}}`);
    bookingRequestSchema.safeParse({ ...validBooking(), ...body });
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(({} as Record<string, unknown>).p2).toBeUndefined();
  });
});

test.describe("availability schemas", () => {
  const q = { practitionerId: UUID, serviceId: UUID, date: "2026-10-24" };
  test("uuid + real date", () => {
    expect(ok(availabilityQuerySchema, q)).toBe(true);
    for (const bad of [
      { ...q, date: "2026-02-30" },
      { ...q, date: "2026-10-24 " },
      { ...q, practitionerId: "x" },
      { ...q, serviceId: "" },
      { ...q, practitionerId: UUID + "'" },
    ])
      expect(ok(availabilityQuerySchema, bad)).toBe(false);
    expect(ok(availabilityDaysQuerySchema, { practitionerId: UUID, serviceId: UUID })).toBe(true);
    expect(ok(availabilityDaysQuerySchema, { practitionerId: UUID })).toBe(false);
  });
  test("[FINDING-candidate] the date has no window bound in the schema (past / 9999 pass); handler must enforce", () => {
    expect(ok(availabilityQuerySchema, { ...q, date: "1999-01-01" })).toBe(true);
    expect(ok(availabilityQuerySchema, { ...q, date: "9999-12-31" })).toBe(true);
  });
});

test.describe("adminBooking outcomes", () => {
  test("enum is closed to the three outcomes", () => {
    expect([...ADMIN_BOOKING_OUTCOMES]).toEqual(["completed", "no_show", "cancelled"]);
  });
});
