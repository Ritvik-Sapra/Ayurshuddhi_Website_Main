import { test, expect } from "@playwright/test";
import { DEFAULT_NEXT_PATH, safeNextPath } from "@ayurshuddhi/shared/safeNextPath";

const D = DEFAULT_NEXT_PATH;

test.describe("safeNextPath: everything off-site / ambiguous falls back", () => {
  const hostile: Record<string, unknown> = {
    empty: "",
    null: null,
    undefined: undefined,
    absolute: "https://evil.test/",
    absoluteHttp: "http://evil.test",
    protoRelative: "//evil.test",
    protoRelativePath: "//evil.test/a",
    triple: "///evil.test",
    backslash: "/\\evil.test",
    backslashFirst: "\\/evil.test",
    doubleBackslash: "\\\\evil.test",
    slashBackslashSlash: "/\\/evil.test",
    tabInside: "/\t/evil.test",
    lfInside: "/\n/evil.test",
    crInside: "/\r/evil.test",
    crlfHeaderInjection: "/a\r\nSet-Cookie: x=1",
    spaceLeading: " /profile",
    spaceTrailing: "/profile ",
    spaceInside: "/a b",
    nul: "/a\u0000b",
    del: "/a\u007fb",
    noLeadingSlash: "profile",
    dotSlash: "./profile",
    javascript: "javascript:alert(1)",
    jsSlash: "/javascript:alert(1)\\",
    data: "data:text/html,<script>1</script>",
    mailto: "mailto:a@b.c",
    authorityTrick: "@evil.test",
    queryOnly: "?next=/",
    hashOnly: "#/",
    percentEncodedLeadingSlash: "%2F%2Fevil.test",
    percentEncodedBackslash: "%5Cevil.test",
  };
  for (const [name, value] of Object.entries(hostile)) {
    test(name, () => expect(safeNextPath(value as string)).toBe(D));
  }

  test("max+1 sized input does not throw (no ReDoS on 1MB)", () => {
    const start = Date.now();
    safeNextPath("/" + "a".repeat(1_000_000));
    safeNextPath("/" + "a".repeat(1_000_000) + "\\");
    expect(Date.now() - start).toBeLessThan(500);
  });

  test("numbers / objects fall back (type confusion)", () => {
    expect(safeNextPath(123 as unknown as string)).toBe(D);
    expect(safeNextPath({} as unknown as string)).toBe(D);
    expect(safeNextPath(true as unknown as string)).toBe(D);
  });

  // Next.js searchParams can be string[] for ?next=/a&next=/b. The callers guard with typeof,
  // but the function itself returns the array object unchanged (regex.test coerces it).
  // test.fail: expected to fail today (documents the hardening gap; every caller guards typeof).
  test.fail("[HARDENING] string[] must not be returned as the 'safe' path", () => {
    const out = safeNextPath(["/a", "/b"] as unknown as string);
    expect(typeof out).toBe("string");
  });
});

test.describe("safeNextPath: legit paths pass unchanged", () => {
  for (const p of [
    "/",
    "/profile",
    "/book",
    "/book?service=abhyanga",
    "/book?a=1&b=2#slots",
    "/signup?complete=1&next=%2Fbook",
    "/reset-password",
    "/a/b/c",
    "/%2F%2Fevil.test", // stays a same-origin path (encoded slashes are not authority)
    "/%5Cevil.test",
    "/.//evil.test", // normalises to a same-origin path
    "/@evil.test",
    "/हिन्दी", // Devanagari path
  ]) {
    test(p, () => expect(safeNextPath(p)).toBe(p));
  }
});

// Characters the regex does let through: record how each resolves against the site origin so a
// future change that breaks the same-origin guarantee fails here.
test.describe("allowed-but-odd characters still resolve same-origin", () => {
  const origin = "https://ayurshuddhi.test";
  for (const p of [
    "/‮/evil.test", // RTL override
    "/​/evil.test", // zero-width space
    "/ /evil.test",
    "/﻿/evil.test",
    "/／/evil.test", // fullwidth solidus
    "/∕evil.test",
    "/.//evil.test",
    "/%2e%2e//evil.test",
    "/..//evil.test",
    "/ /evil.test",
  ]) {
    test(JSON.stringify(p), () => {
      const out = safeNextPath(p);
      expect(new URL(out, origin).origin).toBe(origin);
    });
  }
  test("WHATWG URL treats '/\\' as slash: guarded by the regex", () => {
    expect(new URL("/\\evil.test", origin).origin).toBe("https://evil.test");
    expect(safeNextPath("/\\evil.test")).toBe(D);
  });
});
