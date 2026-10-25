import { test, expect } from "@playwright/test";
import { normaliseIndianMobile, phonePattern } from "@ayurshuddhi/shared/schemas/phone";

// handlers/book.ts:33 is not exported (module is server-only and pulls the DB); this is its one-line
// body verbatim: the value stored in bookings.patient_phone as the clinic's snapshot. The booking
// caps and the advisory lock key on patient_id only (see e2e book-api.spec.ts), so a phone number,
// which is unverified and shared, can no longer be used to lock another member out.
const bookingPhone = (phone: string) => normaliseIndianMobile(phone) ?? phone.replace(/[\s-]/g, "");

test.describe("booking phone snapshot (book.ts: caps are per account, counted by patient_id only)", () => {
  test("two spellings of one number give the same stored value", () => {
    expect(bookingPhone("98765 43210")).toBe(bookingPhone("+91-9876543210"));
  });
  test("every spelling of one real number canonicalises to one value that fits the 10-16 char CHECK", () => {
    const spellings = [
      "9876543210",
      "09876543210",
      "919876543210",
      "0091 9876543210",
      "+91 98765 43210",
      "+91 0 9876543210",
    ];
    for (const s of spellings) {
      expect(phonePattern.test(s), s).toBe(true);
      expect(bookingPhone(s).length, s).toBeGreaterThanOrEqual(10);
      expect(bookingPhone(s).length, s).toBeLessThanOrEqual(16);
    }
    const keys = new Set(spellings.map(bookingPhone));
    expect(keys.size, JSON.stringify([...keys])).toBe(1);
    expect([...keys][0]).toBe("+919876543210");
  });
});
