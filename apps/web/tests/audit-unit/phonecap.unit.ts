import { test, expect } from "@playwright/test";
import { normaliseIndianMobile, phonePattern } from "@ayurshuddhi/shared/schemas/phone";

// handlers/book.ts:33 is not exported (module is server-only and pulls the DB); this is its one-line
// body verbatim: the value POST /api/book uses as the per-phone key for the booking caps and the
// advisory lock, and stores in bookings.patient_phone.
const bookingPhone = (phone: string) => normaliseIndianMobile(phone) ?? phone.replace(/[\s-]/g, "");

test.describe("per-phone booking caps (book.ts: 2 upcoming / 5 per 24h, counted by patient_phone OR patient_id)", () => {
  test("phone is NOT verified: any member can claim any number, so the caps can be spent against someone else's number", () => {
    // Attacker profile phone and victim profile phone canonicalise to the same key.
    expect(bookingPhone("98765 43210")).toBe(bookingPhone("+91-9876543210"));
  });
  test("[FINDING] one real number has many spellings that all pass phonePattern, fit 10-16 chars, and yield DIFFERENT cap keys", () => {
    const spellings = ["9876543210", "09876543210", "919876543210", "0091 9876543210", "+91 (98765) 43210".replace(/[()]/g, ""), "+91 0 9876543210"];
    for (const s of spellings) {
      expect(phonePattern.test(s), s).toBe(true);
      expect(bookingPhone(s).length, s).toBeGreaterThanOrEqual(10);
      expect(bookingPhone(s).length, s).toBeLessThanOrEqual(16);
    }
    const keys = new Set(spellings.map(bookingPhone));
    // Desired: 1 canonical key. Actual: several.
    expect(keys.size, JSON.stringify([...keys])).toBe(1);
  });
});
