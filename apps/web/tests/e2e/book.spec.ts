import { expect, test, type Page } from "@playwright/test";
import { addDays, clinicToday } from "@ayurshuddhi/shared/dates";
import { bookingDateRange, bookingRequestSchema } from "@ayurshuddhi/shared/schemas/bookingRequest";
import { normaliseIndianMobile } from "@ayurshuddhi/shared/schemas/phone";
import { SERVICES } from "@ayurshuddhi/shared/services";
import { seedMember } from "./support/db";
import { newTestUser, signIn, type TestUser } from "./support/session";

// The server's Supabase Auth is the local mock (tests/e2e/support/mock-supabase.mjs) and its
// database is unreachable, so these tests never touch the real project. POST /api/book is mocked
// wherever a request would reach the database.

const inThreeDays = () => addDays(clinicToday(), 3);

test.beforeEach(async ({ page }) => {
  await page.route("**/api/me", (route) =>
    route.fulfill({
      json: {
        fullName: "Test Member",
        email: "member@example.com",
        avatarUrl: null,
        profileComplete: true,
        hasConsent: true,
      },
    }),
  );
});

test.describe("booking rules", () => {
  test("phone numbers normalise to +91XXXXXXXXXX", () => {
    for (const input of ["9876543210", "+91 98765 43210", "+91-98765-43210", "+919876543210"]) {
      expect(normaliseIndianMobile(input), input).toBe("+919876543210");
    }
    for (const input of ["5876543210", "987654321", "+44 7700 900123", "98765abcde"]) {
      expect(normaliseIndianMobile(input), input).toBeNull();
    }
  });

  test("the date must fall between today and 90 days ahead (clinic time)", () => {
    const { min, max } = bookingDateRange();
    const base = {
      service: "ayurveda",
      timeWindow: "any",
      consultationType: "in_person",
      contactName: "Test Member",
      contactPhone: "9876543210",
    };
    expect(bookingRequestSchema.safeParse({ ...base, preferredDate: min }).success).toBe(true);
    expect(bookingRequestSchema.safeParse({ ...base, preferredDate: max }).success).toBe(true);
    expect(
      bookingRequestSchema.safeParse({ ...base, preferredDate: addDays(min, -1) }).success,
    ).toBe(false);
    expect(
      bookingRequestSchema.safeParse({ ...base, preferredDate: addDays(max, 1) }).success,
    ).toBe(false);
    expect(bookingRequestSchema.safeParse({ ...base, preferredDate: "2026-02-30" }).success).toBe(
      false,
    );
  });
});

test.describe("/book signed out", () => {
  test("redirects to log in and keeps the query for afterwards", async ({ page }) => {
    await page.goto("/book?service=panchakarma&date=2030-01-01");
    await expect(page).toHaveURL(
      /\/login\?next=%2Fbook%3Fservice%3Dpanchakarma%26date%3D2030-01-01$/,
    );
  });

  test("the API refuses an anonymous request", async ({ request }) => {
    const response = await request.post("/api/book", { data: {} });
    expect(response.status()).toBe(401);
  });
});

test.describe("/book signed in", () => {
  let user: TestUser;
  test.beforeEach(async ({ context, baseURL }) => {
    // A member who can book: complete profile and current consent (in the test database).
    user = newTestUser();
    await seedMember(user);
    await signIn(context, baseURL!, user);
  });

  async function open(page: Page, query = "") {
    await page.goto(`/book${query}`);
    await expect(
      page.getByRole("heading", { level: 1, name: "Request a consultation" }),
    ).toBeVisible();
  }

  test("prefills from the account and the query", async ({ page }) => {
    const date = inThreeDays();
    await open(page, `?service=agni-karma&date=${date}`);
    await expect(page.getByLabel("Service")).toHaveValue("agni-karma");
    await expect(page.getByLabel("Preferred date")).toHaveValue(date);
    await expect(page.getByLabel("Full Name")).toHaveValue("Test Member");
    const email = page.getByLabel("Email");
    await expect(email).toHaveValue(user.email);
    await expect(email).toHaveAttribute("readonly", "");
    await expect(page.getByRole("radio", { name: "No preference" })).toBeChecked();
    await expect(page.getByRole("radio", { name: "In person" })).toBeChecked();
  });

  test("ignores an invalid service or a date out of range", async ({ page }) => {
    await open(page, `?service=not-a-service&date=${addDays(clinicToday(), 200)}`);
    await expect(page.getByLabel("Service")).toHaveValue("ayurveda");
    await expect(page.getByLabel("Preferred date")).toHaveValue("");
  });

  test("submits and shows the request confirmation", async ({ page }) => {
    let body: Record<string, unknown> = {};
    await page.route("**/api/book", (route) => {
      body = route.request().postDataJSON();
      return route.fulfill({ json: { ok: true, reference: "AB12CD34" } });
    });
    await open(page, "?service=panchakarma");
    // The seeded profile prefills the phone; clear it to see the validation.
    await page.getByLabel("Mobile number").fill("");
    await page.getByRole("button", { name: "Send request" }).click();
    await expect(page.getByText("Please choose a preferred date")).toBeVisible();
    await expect(page.getByText("Please enter a 10-digit Indian mobile number")).toBeVisible();

    await page.getByLabel("Preferred date").fill(inThreeDays());
    await page.getByText("Evening", { exact: true }).click();
    await page.getByText("Online video", { exact: true }).click();
    await page.getByLabel("Mobile number").fill("+91 98765 43210");
    await page.getByLabel("Notes").fill("Lower back pain for two months.");
    await expect(page.getByText("31/500")).toBeVisible();
    await page.getByRole("button", { name: "Send request" }).click();

    const status = page.getByRole("status");
    await expect(status).toContainText("Request sent");
    await expect(status).toContainText("AB12CD34");
    await expect(status).toContainText("This is a request, not a confirmed booking.");
    await expect(status).toContainText("We will contact you shortly");
    expect(body).toMatchObject({
      service: "panchakarma",
      preferredDate: inThreeDays(),
      timeWindow: "evening",
      consultationType: "online_video",
      contactName: "Test Member",
      contactPhone: "+919876543210",
      notes: "Lower back pain for two months.",
    });
    // The email is never sent: the server takes it from the session.
    expect(body).not.toHaveProperty("email");
  });

  const failures = [
    {
      status: 409,
      code: "duplicate_request",
      text: "You already have an open request for this service on this date.",
    },
    { status: 429, code: "too_many_open", text: "You already have 5 requests waiting" },
    { status: 429, code: "rate_limited", text: "several requests in the last hour" },
  ];
  for (const failure of failures) {
    test(`shows the ${failure.code} message`, async ({ page }) => {
      await page.route("**/api/book", (route) =>
        route.fulfill({
          status: failure.status,
          json: { ok: false, code: failure.code, message: "server text" },
        }),
      );
      await open(page);
      await page.getByLabel("Preferred date").fill(inThreeDays());
      await page.getByLabel("Mobile number").fill("9876543210");
      await page.getByRole("button", { name: "Send request" }).click();
      await expect(page.locator("form [role='alert']")).toContainText(failure.text);
      await expect(page.getByRole("button", { name: "Send request" })).toBeEnabled();
    });
  }

  test("a 400 puts the server's field errors on the fields", async ({ page }) => {
    await page.route("**/api/book", (route) =>
      route.fulfill({
        status: 400,
        json: {
          ok: false,
          message: "Please check the highlighted fields.",
          fieldErrors: { preferredDate: ["That date is no longer available"] },
        },
      }),
    );
    await open(page);
    await page.getByLabel("Preferred date").fill(inThreeDays());
    await page.getByLabel("Mobile number").fill("9876543210");
    await page.getByRole("button", { name: "Send request" }).click();
    await expect(page.getByText("That date is no longer available")).toBeVisible();
    await expect(page.getByText("Please check the highlighted fields.")).toBeVisible();
  });

  test("a 401 (session expired) sends the member to log in", async ({ page }) => {
    await page.route("**/api/book", (route) =>
      route.fulfill({ status: 401, json: { ok: false, code: "unauthorized", message: "x" } }),
    );
    await open(page, "?service=ayurveda");
    await page.getByLabel("Preferred date").fill(inThreeDays());
    await page.getByLabel("Mobile number").fill("9876543210");
    await page.getByRole("button", { name: "Send request" }).click();
    await expect(page).toHaveURL(/\/login\?next=%2Fbook%3Fservice%3Dayurveda$/);
  });

  test("the API validates a signed-in request (400) and quietly drops a filled honeypot", async ({
    page,
  }) => {
    await open(page);
    const invalid = await page.request.post("/api/book", { data: { service: "nope" } });
    expect(invalid.status()).toBe(400);
    const honeypot = await page.request.post("/api/book", {
      data: {
        service: "ayurveda",
        preferredDate: inThreeDays(),
        timeWindow: "any",
        consultationType: "in_person",
        contactName: "Bot",
        contactPhone: "9876543210",
        website: "http://spam.example",
      },
    });
    expect(honeypot.status()).toBe(200);
    expect(await honeypot.json()).toEqual({ ok: true });
  });
});

test.describe("service page booking card", () => {
  for (const service of SERVICES) {
    test(`/${service.slug} starts a booking for ${service.slug}`, async ({ page }) => {
      const posts: string[] = [];
      page.on("request", (request) => {
        if (request.method() !== "GET") posts.push(request.url());
      });
      await page.goto(`/${service.slug}`);
      // Scoped to <main>: while the page streams in, React holds a hidden copy outside it.
      const card = page.locator("main #book");
      await expect(card.getByRole("heading", { name: `Book ${service.name}` })).toBeVisible();
      await expect(card).toContainText("In person or online");
      // A fixed label, not a choice.
      await expect(card.getByRole("combobox")).toHaveCount(0);

      await card.getByRole("button", { name: "Continue to booking" }).click();
      // Signed out, /book sends people to log in and back.
      await expect(page).toHaveURL(
        new RegExp(`/login\\?next=${encodeURIComponent(`/book?service=${service.slug}`)}$`),
      );
      expect(posts).toEqual([]);
    });
  }

  test("a chosen date is passed on, within today to 90 days", async ({ page }) => {
    await page.goto("/naturopathy");
    const date = page.locator("main #book").getByLabel("Preferred date");
    const { min, max } = bookingDateRange();
    await expect(date).toHaveAttribute("min", min);
    await expect(date).toHaveAttribute("max", max);
    const chosen = addDays(clinicToday(), 10);
    await date.fill(chosen);
    await page.getByRole("button", { name: "Continue to booking" }).click();
    await expect(page).toHaveURL(
      new RegExp(
        `/login\\?next=${encodeURIComponent(`/book?service=naturopathy&date=${chosen}`)}$`,
      ),
    );
  });

  test("signed in, the card lands on /book with the service and date filled in", async ({
    page,
    context,
    baseURL,
  }) => {
    const user = newTestUser();
    await seedMember(user);
    await signIn(context, baseURL!, user);
    await page.goto("/agni-karma");
    const chosen = addDays(clinicToday(), 5);
    await page.locator("main #book").getByLabel("Preferred date").fill(chosen);
    await page.getByRole("button", { name: "Continue to booking" }).click();
    await expect(page).toHaveURL(new RegExp(`/book\\?service=agni-karma&date=${chosen}$`));
    await expect(page.getByLabel("Service")).toHaveValue("agni-karma");
    await expect(page.getByLabel("Preferred date")).toHaveValue(chosen);
  });
});
