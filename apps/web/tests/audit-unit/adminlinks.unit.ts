import { test, expect } from "@playwright/test";
import { mailtoHref, phoneLinks, listHref } from "../../../admin/src/frontend/lib/links";
import { contactSchema } from "@ayurshuddhi/shared/schemas/contact";

const base = { fullName: "Asha Rao", subject: "Other", message: "Hello there!!", turnstileToken: "t" };

test.describe("admin mailto: link built from a contact-form email (admin app, MessageDetail.tsx:51)", () => {
  test("z.email rejects '?', '&', '=', '#', '%' in the address, so no mailto: header-field smuggling is possible", () => {
    for (const email of ["x?bcc=attacker@evil.test", "x&body=hi@evil.test", "x=y@b.co", "x#y@b.co", "x%0Abcc:a@b.co"])
      expect(contactSchema.safeParse({ ...base, email }).success, email).toBe(false);
    expect(mailtoHref("a+b@b.co", "Other")).toBe("mailto:a+b@b.co?subject=Re%3A%20Other");
  });
  test("phoneLinks/listHref stay inert for hostile phones/params", () => {
    expect(phoneLinks("javascript:alert(1)").tel).toMatch(/^tel:\+91\d*$/);
    expect(phoneLinks("98765\n43210").whatsapp).toBe("https://wa.me/919876543210");
    expect(listHref("/bookings", { q: "a&b=c#x\n" })).toBe("/bookings?q=a%26b%3Dc%23x%0A");
  });
});
