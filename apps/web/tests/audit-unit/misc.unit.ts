import { test, expect } from "@playwright/test";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { completeProfileHref } from "@/frontend/lib/completeProfileHref";
import { jsonLdString } from "@/frontend/lib/jsonld";
import { safeNextPath } from "@ayurshuddhi/shared/safeNextPath";

test.describe("dbErrorCode / dbErrorConstraint", () => {
  type E = typeof import("@ayurshuddhi/db/errors");
  let dbErrorCode: E["dbErrorCode"], dbErrorConstraint: E["dbErrorConstraint"];
  test.beforeAll(async () => {
    ({ dbErrorCode, dbErrorConstraint } = await import("@ayurshuddhi/db/errors"));
  });
  test("direct, wrapped (Drizzle cause), deep chains", () => {
    expect(dbErrorCode({ code: "23505" })).toBe("23505");
    expect(dbErrorCode(new Error("x", { cause: { code: "23P01" } }))).toBe("23P01");
    expect(dbErrorCode({ cause: { cause: { cause: { code: "ECONNREFUSED" } } } })).toBe("ECONNREFUSED");
    expect(dbErrorConstraint({ cause: { constraint_name: "bookings_idempotency_key_key" } })).toBe("bookings_idempotency_key_key");
  });
  test("junk in -> undefined, never throws", () => {
    for (const v of [undefined, null, 0, "code", true, [], {}, { code: 5 }, { code: null }, { cause: null }, { cause: "x" }, Symbol("s")])
      expect(dbErrorCode(v as unknown)).toBeUndefined();
    expect(dbErrorConstraint({ constraint_name: 1 })).toBeUndefined();
  });
  test("an error whose message contains PII is not echoed (only the code string is returned)", () => {
    const e = Object.assign(new Error('duplicate key value (patient_phone)=(+919876543210)'), { code: "23505" });
    expect(dbErrorCode(e)).toBe("23505");
  });
});

test.describe("completeProfileHref", () => {
  test("encodes next so it cannot add params or break out", () => {
    const h = completeProfileHref("/book?service=a&x=1#frag");
    const u = new URL(h, "https://site.test");
    expect(u.pathname).toBe("/signup");
    expect([...u.searchParams.keys()].sort()).toEqual(["complete", "next"]);
    expect(u.searchParams.get("next")).toBe("/book?service=a&x=1#frag");
    expect(u.origin).toBe("https://site.test");
  });
  test("hostile next values stay inside one param, and re-sanitise to the default at the consumer", () => {
    for (const v of ["//evil.test", "https://evil.test", "\\\\evil.test", "/\r\nSet-Cookie:a=b", "&complete=0&next=//evil.test", "‮", "javascript:alert(1)", ""]) {
      const u = new URL(completeProfileHref(v), "https://site.test");
      expect(u.origin).toBe("https://site.test");
      expect(u.searchParams.getAll("next")).toEqual([v]);
      expect(u.searchParams.getAll("complete")).toEqual(["1"]);
      const consumed = safeNextPath(u.searchParams.get("next"));
      expect(new URL(consumed, "https://site.test").origin).toBe("https://site.test");
    }
  });
  test("no raw control chars in the produced href", () => {
    expect(completeProfileHref("/a\r\nb\u0000")).not.toMatch(/[\u0000-\u001f]/);
  });
});

test.describe("jsonLdString", () => {
  test("neutralises </script>, <!-- and tags", () => {
    const hostile = { name: "</script><script>alert(1)</script>", d: "<!-- x --><img src=x onerror=1>", amp: "&lt;", u: "  " };
    const out = jsonLdString(hostile);
    expect(out).not.toContain("<");
    expect(out.toLowerCase()).not.toContain("</script");
    expect(JSON.parse(out)).toEqual(hostile); // lossless
  });
  test("handles nested / arrays / undefined", () => {
    expect(jsonLdString({ a: [{ b: "<" }] })).toBe('{"a":[{"b":"\\u003c"}]}');
  });
});

test.describe("welcome email (real sendWelcomeEmail against a local capture server standing in for Resend)", () => {
  let server: http.Server;
  let captured: { url?: string; headers?: http.IncomingHttpHeaders; body?: Record<string, unknown> }[] = [];
  let sendWelcomeEmail: typeof import("@/backend/services/email")["sendWelcomeEmail"];
  test.beforeAll(async () => {
    server = http.createServer((req, res) => {
      let data = "";
      req.on("data", (c) => (data += c));
      req.on("end", () => {
        captured.push({ url: req.url, headers: req.headers, body: JSON.parse(data || "{}") });
        res.setHeader("content-type", "application/json");
        res.end(JSON.stringify({ id: "mock-id" }));
      });
    });
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    // Resend's SDK reads RESEND_BASE_URL at construction, so set it before importing email.ts.
    process.env.RESEND_BASE_URL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    ({ sendWelcomeEmail } = await import("@/backend/services/email"));
  });
  test.afterAll(() => server.close());

  const html = () => String(captured.at(-1)?.body?.html);
  const text = () => String(captured.at(-1)?.body?.text);

  test("normal send: link is the site origin + /book", async () => {
    captured = [];
    const r = await sendWelcomeEmail({ to: "a@b.co", siteUrl: "https://ayurshuddhi.test/anything?x=1#y" });
    expect(r).toEqual({ ok: true, id: "mock-id" });
    expect(html()).toContain('href="https://ayurshuddhi.test/book"');
    expect(text()).toContain("https://ayurshuddhi.test/book");
  });
  test("hostile siteUrl: attribute break-out, javascript:, userinfo, quotes -> inert or refused", async () => {
    for (const siteUrl of [
      'https://a.test"><script>alert(1)</script>',
      "https://a.test/\" onmouseover=\"alert(1)",
      "javascript:alert(1)",
      "data:text/html,<script>1</script>",
      "https://evil.test@ayurshuddhi.test",
      "https://ayurshuddhi.test\\@evil.test",
      "not a url",
      "",
      "//evil.test",
    ]) {
      captured = [];
      const r = await sendWelcomeEmail({ to: "a@b.co", siteUrl });
      if (captured.length === 0) {
        expect(r.ok, siteUrl).toBe(false);
        continue;
      }
      const h = html();
      expect(h, siteUrl).not.toMatch(/<script/i);
      expect(h, siteUrl).not.toMatch(/\son\w+\s*=/i);
      expect(h, siteUrl).not.toContain("javascript:");
      const hrefs = [...h.matchAll(/href="([^"]*)"/g)].map((m) => m[1]);
      for (const href of hrefs) expect(href, siteUrl).toMatch(/^(https?:\/\/[a-z0-9.:@-]+|null)\/book$/i); // "null/book": non-http(s) siteUrl has origin "null" -> dead relative link, not script
    }
  });
  test("[INFO] link origin follows the siteUrl argument: callers pass request origin, so a spoofed Host would be mailed (Vercel validates Host)", async () => {
    captured = [];
    await sendWelcomeEmail({ to: "a@b.co", siteUrl: "https://attacker.example" });
    expect(html()).toContain('href="https://attacker.example/book"');
  });
  test("recipient header-injection attempts do not become extra recipients/headers in the API call", async () => {
    captured = [];
    await sendWelcomeEmail({ to: "a@b.co\r\nBcc: evil@x.co", siteUrl: "https://ayurshuddhi.test" });
    // The SDK sends JSON; `to` is a single string value, never parsed into headers.
    expect(typeof captured[0]?.body?.to).toBe("string");
    expect(Object.keys(captured[0]?.body ?? {}).sort()).toEqual(["from", "html", "subject", "text", "to"]);
  });
  test("no user-controlled string reaches the HTML other than the escaped link", async () => {
    captured = [];
    await sendWelcomeEmail({ to: "<img src=x onerror=1>@b.co", siteUrl: "https://ayurshuddhi.test" });
    expect(html()).not.toContain("onerror");
    expect(html()).not.toContain("@b.co");
  });
});
