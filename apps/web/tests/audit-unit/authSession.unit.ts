import { test, expect } from "@playwright/test";
const userId = "11111111-1111-4111-8111-111111111111";
const sessionId = "22222222-2222-4222-8222-222222222222";

test("session checks refuse missing, malformed and mismatched verified claims", async () => {
  const { createDb } = await import("@ayurshuddhi/db/client");
  const { hasAuthSession } = await import("@ayurshuddhi/db/authSession");
  const db = createDb("postgres://postgres:postgres@127.0.0.1:1/postgres", {
    connectTimeoutSeconds: 1,
  });
  for (const claims of [
    undefined,
    {},
    { sub: userId },
    { sub: userId, session_id: "bad" },
    { sub: "another-user", session_id: sessionId },
  ]) {
    expect(await hasAuthSession(db, claims, userId)).toBe(false);
  }
});

test("session checks fail closed when the session store is unavailable", async () => {
  const { createDb } = await import("@ayurshuddhi/db/client");
  const { hasAuthSession } = await import("@ayurshuddhi/db/authSession");
  const db = createDb("postgres://postgres:postgres@127.0.0.1:1/postgres", {
    connectTimeoutSeconds: 1,
  });
  await expect(
    hasAuthSession(db, { sub: userId, session_id: sessionId }, userId),
  ).rejects.toThrow();
});
