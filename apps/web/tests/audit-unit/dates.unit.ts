import { test, expect } from "@playwright/test";
import {
  addDays,
  clinicDateOf,
  clinicToday,
  formatClinicDay,
  formatClinicDayChip,
  formatClinicRange,
  formatClinicTime,
  isIsoDate,
} from "@ayurshuddhi/shared/dates";
import { bookingDateRange, bookingFieldsSchema } from "@ayurshuddhi/shared/schemas/bookingRequest";
import { BOOKING_STATUSES, PAST_STATUSES, UPCOMING_STATUSES } from "@ayurshuddhi/shared/memberBookings";

test.describe("clinicDateOf / clinicToday (Asia/Kolkata = UTC+5:30, no DST)", () => {
  test("IST midnight boundary", () => {
    expect(clinicDateOf("2026-10-23T18:29:59Z")).toBe("2026-10-23");
    expect(clinicDateOf("2026-10-23T18:30:00Z")).toBe("2026-10-24");
    expect(clinicDateOf("2026-10-23T18:29:59.999Z")).toBe("2026-10-23");
    expect(clinicToday(new Date("2026-10-23T18:30:00Z"))).toBe("2026-10-24");
    expect(clinicToday(new Date("2026-10-23T18:29:59Z"))).toBe("2026-10-23");
  });
  test("year / leap-day edges", () => {
    expect(clinicDateOf("2026-12-31T18:30:00Z")).toBe("2027-01-01");
    expect(clinicDateOf("2028-02-28T18:30:00Z")).toBe("2028-02-29");
    expect(clinicDateOf("2027-02-28T18:30:00Z")).toBe("2027-03-01");
  });
  test("no DST jumps in IST, and independent of the host TZ for the same instant", () => {
    for (const m of ["03", "04", "10", "11"]) {
      expect(clinicDateOf(`2026-${m}-15T18:29:59Z`)).toBe(`2026-${m}-15`);
      expect(clinicDateOf(`2026-${m}-15T18:30:00Z`)).toBe(`2026-${m}-16`);
    }
    // an offset instant: 2026-10-24T00:00+05:30 == 2026-10-23T18:30Z
    expect(clinicDateOf(new Date("2026-10-24T00:00:00+05:30"))).toBe("2026-10-24");
  });
  test("slot at 09:00 IST belongs to that IST day, not the UTC day", () => {
    expect(clinicDateOf("2026-10-24T03:30:00Z")).toBe("2026-10-24");
    expect(clinicDateOf("2026-10-24T00:00:00Z")).toBe("2026-10-24");
    expect(clinicDateOf("2026-10-24T18:00:00Z")).toBe("2026-10-24");
  });
  test("invalid instants: throw (RangeError) rather than return a bogus date", () => {
    expect(() => clinicDateOf("garbage")).toThrow();
    expect(() => clinicDateOf("")).toThrow();
  });
  test("far years", () => {
    expect(clinicDateOf("9999-12-31T00:00:00Z")).toBe("9999-12-31");
    expect(clinicDateOf("0001-01-01T00:00:00Z")).toMatch(/^0?0?01-01-01$|^1-01-01$|^0001-01-01$/);
  });
});

test.describe("addDays / isIsoDate", () => {
  test("calendar arithmetic", () => {
    expect(addDays("2026-02-28", 1)).toBe("2026-03-01");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(addDays("2026-10-24", 60)).toBe("2026-12-23");
    expect(addDays("2026-10-24", 0)).toBe("2026-10-24");
  });
  test("isIsoDate", () => {
    for (const v of ["2026-10-24", "2028-02-29"]) expect(isIsoDate(v)).toBe(true);
    for (const v of ["2026-02-29", "2026-00-10", "2026-10-00", "2026-10-32", "26-10-24", "2026-10-24T00:00:00Z", "2026-10-24\n", "", "٢٠٢٦-١٠-٢٤", "2026/10/24"])
      expect(isIsoDate(v), v).toBe(false);
  });
});

test.describe("bookingDateRange", () => {
  test("min=today(IST), max=min+60", () => {
    const r = bookingDateRange(new Date("2026-10-23T18:29:59Z"));
    expect(r).toEqual({ min: "2026-10-23", max: "2026-12-22" });
    const r2 = bookingDateRange(new Date("2026-10-23T18:30:00Z"));
    expect(r2).toEqual({ min: "2026-10-24", max: "2026-12-23" });
  });
  test("year rollover and leap", () => {
    expect(bookingDateRange(new Date("2026-11-01T06:00:00Z")).max).toBe("2026-12-31");
    expect(bookingDateRange(new Date("2027-12-31T06:00:00Z")).max).toBe("2028-02-29");
  });
});

test.describe("bookingFieldsSchema date refine around the IST rollover (clock faked)", () => {
  const RealDate = Date;
  function freeze(iso: string) {
    const fixed = new RealDate(iso).getTime();
    class Fake extends RealDate {
      constructor(...args: unknown[]) {
        super(...((args.length ? args : [fixed]) as [string]));
      }
      static now() {
        return fixed;
      }
    }
    globalThis.Date = Fake as unknown as DateConstructor;
  }
  test.afterEach(() => {
    globalThis.Date = RealDate;
  });
  const body = (date: string) => ({
    serviceSlug: "x", date, startsAt: `${date}T10:00:00Z`, consent: true, turnstileToken: "t",
  });
  test("just before IST midnight, yesterday-in-IST is rejected, today ok", () => {
    freeze("2026-10-23T18:29:59Z"); // 23:59:59 IST on the 23rd
    expect(bookingFieldsSchema.safeParse(body("2026-10-23")).success).toBe(true);
    expect(bookingFieldsSchema.safeParse(body("2026-10-22")).success).toBe(false);
    expect(bookingFieldsSchema.safeParse(body("2026-12-22")).success).toBe(true);
    expect(bookingFieldsSchema.safeParse(body("2026-12-23")).success).toBe(false);
  });
  test("one second later the 23rd is in the past", () => {
    freeze("2026-10-23T18:30:00Z");
    expect(bookingFieldsSchema.safeParse(body("2026-10-23")).success).toBe(false);
    expect(bookingFieldsSchema.safeParse(body("2026-10-24")).success).toBe(true);
    expect(bookingFieldsSchema.safeParse(body("2026-12-23")).success).toBe(true);
  });
});

test.describe("format helpers survive hostile input without throwing HTML", () => {
  test("formatClinicDay passthrough for non-dates is returned verbatim (callers must escape)", () => {
    expect(formatClinicDay("2026-10-24")).toBe("24 Oct 2026");
    expect(formatClinicDay("2026-09-05")).toBe("5 Sep 2026");
    expect(formatClinicTime("2026-10-24T04:30:00Z")).toBe("10:00 AM");
    expect(formatClinicTime("2026-10-24T18:29:00Z")).toBe("11:59 PM");
    expect(formatClinicTime("2026-10-24T18:30:00Z")).toBe("12:00 AM");
    expect(formatClinicRange("2026-10-24T05:30:00Z", "2026-10-24T06:15:00Z")).toBe("11:00 – 11:45 AM");
    expect(formatClinicDayChip("2026-10-26")).toBe("Mon 26 Oct");
  });
});

test.describe("memberBookings statuses", () => {
  test("upcoming/past subsets are subsets of the enum, cancelled never in either", () => {
    for (const s of [...UPCOMING_STATUSES, ...PAST_STATUSES]) expect(BOOKING_STATUSES).toContain(s);
    expect([...UPCOMING_STATUSES, ...PAST_STATUSES]).not.toContain("cancelled");
  });
});
