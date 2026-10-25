import { expect, test } from "@playwright/test";
import { mailtoHref, phoneLinks, safeHref } from "../../../admin/src/frontend/lib/links";

// The admin app's link helpers: nothing a patient typed can become a scheme, a mailto header or an
// extra URL part.

test.describe("phoneLinks", () => {
  test("keeps only digits and a leading +", () => {
    expect(phoneLinks("+91 98765 43210")).toEqual({
      tel: "tel:+919876543210",
      whatsapp: "https://wa.me/919876543210",
    });
    expect(phoneLinks("+91 98765\n43210")).toEqual(phoneLinks("+919876543210"));
    expect(phoneLinks("09876543210")?.tel).toBe("tel:+919876543210");
    expect(phoneLinks("9876543210")?.whatsapp).toBe("https://wa.me/919876543210");
  });

  test("hostile values never leave digits in the links", () => {
    for (const phone of [
      "javascript:alert(1)",
      "+9198765?text=hi&x=y#z43210",
      "tel:+91123;ext=1",
      "../../etc/passwd",
      "<script>1234567890</script>",
    ]) {
      const links = phoneLinks(phone);
      if (links === null) continue;
      expect(links.tel, phone).toMatch(/^tel:\+\d{7,15}$/);
      expect(links.whatsapp, phone).toMatch(/^https:\/\/wa\.me\/\d{7,15}$/);
    }
    expect(phoneLinks("javascript:alert(1)")).toBeNull();
  });

  test("something that is not a phone number gets no link", () => {
    expect(phoneLinks("")).toBeNull();
    expect(phoneLinks("call me")).toBeNull();
    expect(phoneLinks("1".repeat(16))).toBeNull();
  });
});

test.describe("mailtoHref", () => {
  test("a plain address becomes a mailto link, with the subject encoded", () => {
    expect(mailtoHref("asha@example.com")).toBe("mailto:asha@example.com");
    expect(mailtoHref("asha@example.com", "Hi & bye?")).toBe(
      "mailto:asha@example.com?subject=Re%3A%20Hi%20%26%20bye%3F",
    );
  });

  test("extra recipients, headers and URL parts are refused", () => {
    for (const email of [
      "x@y.com?bcc=evil@z.com",
      "x@y.com&cc=evil@z.com",
      "x@y.com,evil@z.com",
      "x@y.com;evil@z.com",
      "x@y.com\r\nBcc: evil@z.com",
      "x@y.com#frag",
      "javascript:alert(1)",
      "x y@z.com",
      "",
    ]) {
      expect(mailtoHref(email), JSON.stringify(email)).toBeNull();
    }
  });
});

test.describe("safeHref", () => {
  test("allows http, https, mailto, tel and same-site paths", () => {
    for (const href of [
      "https://example.com/a",
      "http://example.com",
      "mailto:a@b.co",
      "tel:+919876543210",
      "/bookings?q=1",
    ]) {
      expect(safeHref(href), href).toBe(href);
    }
  });

  test("refuses every other scheme and protocol-relative paths", () => {
    for (const href of [
      "javascript:alert(1)",
      "JaVaScRiPt:alert(1)",
      "data:text/html,<script>1</script>",
      "vbscript:x",
      "file:///etc/passwd",
      "//evil.com",
      "/\\evil.com",
      "x@y.com",
      "",
    ]) {
      expect(safeHref(href), href).toBeNull();
    }
  });
});
