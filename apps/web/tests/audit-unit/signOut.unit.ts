import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test, expect } from "@playwright/test";
import type { CookieOptions, SetAllCookies } from "@supabase/ssr";

const storageKey = "sb-localhost-auth-token";

test("web and admin sign-out call the same shared implementation", () => {
  const read = (file: string) => readFileSync(resolve(__dirname, "../../../..", file), "utf8");
  const web = read("apps/web/src/backend/services/signOut.ts");
  const admin = read("apps/admin/src/backend/actions/auth.ts");
  expect(web).toContain('import { signOut as signOutSession } from "@ayurshuddhi/db/signOut"');
  expect(web).toContain("return signOutSession({");
  expect(admin).toContain('import { signOut } from "@ayurshuddhi/db/signOut"');
  expect(admin).toContain("await signOut({");
  expect(read("apps/web/src/backend/actions/auth.ts")).toContain("redirect(await signOut())");
  expect(read("apps/web/src/backend/handlers/signOut.ts")).toContain("await signOut()");
  for (const caller of [web, admin]) expect(caller).not.toContain("auth.signOut(");
});

test("sign-out transitions are explicit and fallback is terminal", async () => {
  const { transitionSignOut } = await import("@ayurshuddhi/db/signOut");
  expect(transitionSignOut("signed_in", "revoke")).toBe("revoking");
  expect(transitionSignOut("revoking", "revoked")).toBe("signed_out");
  expect(transitionSignOut("revoking", "fallback")).toBe("signed_out_fallback");
  expect(() => transitionSignOut("signed_out_fallback", "revoked")).toThrow();
});

for (const app of ["web", "admin"] as const) {
  for (const outcome of ["success", "error", "timeout"] as const) {
    test(`${app} shared sign-out preserves ${outcome} cleanup and ignores late fallback writes`, async () => {
      const { signOut } = await import("@ayurshuddhi/db/signOut");
      const names = [
        storageKey,
        `${storageKey}.0`,
        `${storageKey}-code-verifier`,
        `${storageKey}-flows-code-verifier`,
        `${storageKey}-flow-12345678-code-verifier.0`,
        "sb-other-auth-token",
      ];
      const values = new Map(names.map((name) => [name, "original"]));
      const writes: { name: string; value: string; options: CookieOptions }[] = [];
      const events: string[] = [];
      let writeCookies: SetAllCookies = () => {};
      let finishGlobal: ((value: { error: null }) => void) | undefined;
      const destination = await signOut({
        jar: {
          getAll: () => [...values].map(([name, value]) => ({ name, value })),
          set(name, value, options) {
            writes.push({ name, value, options });
            if (options.maxAge === 0) values.delete(name);
            else values.set(name, value);
          },
        },
        createClient: async (setAll) => {
          writeCookies = setAll;
          return {
            auth: {
              async signOut({ scope }) {
                events.push(scope);
                if (scope === "global" && outcome === "timeout") {
                  return new Promise<{ error: null }>((resolve) => {
                    finishGlobal = resolve;
                  });
                }
                await setAll([{ name: storageKey, value: "", options: { maxAge: 0 } }], {});
                return {
                  error: scope === "global" && outcome === "error" ? new Error("offline") : null,
                };
              },
            },
          };
        },
        supabaseUrl: "http://localhost:54329",
        cookieOptions: { path: "/", sameSite: "lax", secure: app === "admin" },
        ...(app === "web"
          ? {
              clearRecoveryGrant: async () => {
                events.push("recovery");
              },
            }
          : {}),
      });
      expect(events).toEqual([
        ...(app === "web" ? ["recovery"] : []),
        "global",
        ...(outcome === "success" ? [] : ["local"]),
      ]);
      expect(destination).toBe(outcome === "success" ? "/login" : "/login?signout=local");
      expect(values.has(storageKey)).toBe(false);
      if (outcome !== "success") {
        expect([...values.keys()]).toEqual(["sb-other-auth-token"]);
        const count = writes.length;
        finishGlobal?.({ error: null });
        await writeCookies([{ name: storageKey, value: "late-session", options: {} }], {});
        expect(writes).toHaveLength(count);
        expect(writes.filter(({ name }) => name.includes("code-verifier"))).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              options: { path: "/", sameSite: "lax", secure: app === "admin", maxAge: 0 },
            }),
          ]),
        );
      }
    });
  }
}
