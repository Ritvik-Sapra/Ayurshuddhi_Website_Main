import { expect, test } from "./support/browser";
import { seedMember } from "./support/db";
import { newTestUser, signIn } from "./support/session";
import { TURNSTILE_TOKEN } from "./support/turnstile";

for (const scenario of [
  { eligibility: "consent_required", phone: "+91 98765 43210", consent: "outdated" },
  { eligibility: "profile_incomplete", phone: null, consent: "current" },
] as const) {
  test(`server and client agree on ${scenario.eligibility} when only one requirement is met`, async ({
    page,
    context,
    baseURL,
  }) => {
    const user = newTestUser();
    await seedMember(user, scenario);
    await signIn(context, baseURL!, user);
    const member = await (await context.request.get("/api/me")).json();
    expect(member).toMatchObject({
      eligibility: scenario.eligibility,
      profileComplete: scenario.phone !== null,
      hasConsent: scenario.consent === "current",
    });

    const denied = await context.request.post("/api/contact", {
      data: {
        fullName: "Test Member",
        email: user.email,
        phone: "",
        subject: "General Inquiry",
        message: "Hello, I would like to know more about Panchakarma.",
        website: "",
        turnstileToken: TURNSTILE_TOKEN,
      },
    });
    expect(denied.status()).toBe(403);
    expect((await denied.json()).code).toBe(member.eligibility);

    await page.goto("/contact");
    await expect(page).toHaveURL(
      (url) =>
        url.pathname === "/signup" &&
        url.searchParams.get("complete") === "1" &&
        url.searchParams.get("next") === "/contact",
    );
  });
}

for (const eligibility of ["usable", "profile_incomplete", "consent_required"] as const) {
  test(`client consumes ${eligibility} directly despite contradictory legacy flags`, async ({
    page,
  }) => {
    await page.route("**/api/me", (route) =>
      route.fulfill({
        json: {
          fullName: "Test Member",
          email: "member@example.com",
          avatarUrl: null,
          eligibility,
          profileComplete: eligibility !== "usable",
          hasConsent: eligibility !== "usable",
        },
      }),
    );
    const loaded = page.waitForResponse("**/api/me");
    await page.goto("/contact");
    await loaded;
    if (eligibility === "usable") {
      await page.getByLabel("Full Name").fill("Eligible Member");
      await expect(page.getByLabel("Full Name")).toHaveValue("Eligible Member");
      await expect(page).toHaveURL(/\/contact$/);
    } else {
      // There is no server session behind this mocked client response.
      await expect(page).toHaveURL(/\/login\?next=%2Fcontact$/);
    }
  });
}
