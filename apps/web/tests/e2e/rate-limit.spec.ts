import { expect, test, type APIRequestContext } from "./support/browser";
import { newTestUser, signIn } from "./support/session";
import { seedMember, setRole } from "./support/db";
import { TURNSTILE_TOKEN } from "./support/turnstile";

function contact(request: APIRequestContext, email: string, ip: string) {
  return request.post("/api/contact", {
    headers: { "x-real-ip": ip },
    data: {
      fullName: "Limit Tester",
      email,
      subject: "General Inquiry",
      message: "Checking the rate limiter, please ignore.",
      turnstileToken: TURNSTILE_TOKEN,
    },
  });
}

test("API-05 anonymous and unrelated requests cannot spend a member's contact quota", async ({
  browser,
  request,
  baseURL,
}) => {
  const a = newTestUser();
  const b = newTestUser();
  await seedMember(a);
  await seedMember(b);
  await setRole(b.id, "admin");
  const first = await browser.newContext({ baseURL });
  const second = await browser.newContext({ baseURL });
  try {
    await signIn(first, baseURL!, a);
    await signIn(second, baseURL!, b);
    for (let i = 0; i < 6; i++) {
      expect((await contact(request, a.email, "192.0.2.1")).status()).toBe(401);
    }
    for (let i = 0; i < 5; i++) {
      expect((await contact(first.request, b.email, `192.0.2.${i + 2}`)).status()).toBe(200);
    }
    expect((await contact(first.request, a.email, "192.0.2.9")).status()).toBe(429);
    expect((await contact(second.request, b.email, "192.0.2.9")).status()).toBe(200);
  } finally {
    await Promise.all([first.close(), second.close()]);
  }
});
