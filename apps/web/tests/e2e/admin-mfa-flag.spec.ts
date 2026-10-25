import { expect, test } from "@playwright/test";
import { parseMfaRequired } from "../../../admin/src/backend/auth/mfaFlag";

// ADMIN_MFA_REQUIRED fails safe: only the exact value "0" switches two-factor off.

test.describe("parseMfaRequired", () => {
  test('is false only for exactly "0"', () => {
    expect(parseMfaRequired("0")).toBe(false);
  });

  test("everything else keeps two-factor on", () => {
    for (const value of [
      undefined,
      "",
      "1",
      "false",
      "off",
      "no",
      " 0 ",
      "0 ",
      " 0",
      "00",
      "0\n",
      "true",
    ]) {
      expect(parseMfaRequired(value), JSON.stringify(value)).toBe(true);
    }
  });
});
