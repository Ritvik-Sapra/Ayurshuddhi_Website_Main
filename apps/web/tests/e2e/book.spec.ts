import { expect, test, type Page, type Request } from "@playwright/test";
import { addDays, clinicToday, formatClinicDay } from "@ayurshuddhi/shared/dates";
import { bookingDateRange, bookingRequestSchema } from "@ayurshuddhi/shared/schemas/bookingRequest";
import { normaliseIndianMobile } from "@ayurshuddhi/shared/schemas/phone";
import { SERVICES } from "@ayurshuddhi/shared/services";
import { seedMember } from "./support/db";
import { newTestUser, signIn } from "./support/session";

// The server's Supabase Auth is the local mock and its database the throwaway local Postgres
// (tests/e2e/support), seeded with the services "ayurveda" (₹800, 45 min) and "panchakarma"
// (₹1,500, 60 min). Here GET /api/availability and POST /api/book are mocked; book-api.spec.ts
// sends real bookings to the test database.

const inThreeDays = () => addDays(clinicToday(), 3);
/** 9:00 and 9:45 am IST on `date`. */
const slotsFor = (date: string) => [
  { starts_at: `${date}T03:30:00Z`, ends_at: `${date}T04:15:00Z` },
  { starts_at: `${date}T04:15:00Z`, ends_at: `${date}T05:00:00Z` },
];
const CONSENT = /^I agree that AyurshuddhiWellness may use these details/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

test.beforeEach(async ({ page }) => {
  await page.route("**/api/availability?*", (route) => {
    const date = new URL(route.request().url()).searchParams.get("date") ?? "";
    return route.fulfill({ json: { slots: slotsFor(date) } });
  });
});

async function open(page: Page, query = "") {
  await page.goto(`/book${query}`);
  await expect(page.getByRole("heading", { level: 1, name: "Book a consultation" })).toBeVisible();
}

/** Fills everything a guest must, choosing the 9:00 am slot three days ahead. */
async function fillGuest(page: Page) {
  await page.getByLabel("Date").fill(inThreeDays());
  await page.getByRole("radio", { name: "9:00 am" }).check();
  await page.getByLabel("Full Name").fill("Asha Guest");
  await page.getByLabel("Mobile number").fill("98765 43210");
  await page.getByLabel("Email").fill("asha@example.com");
  await page.getByRole("checkbox", { name: CONSENT }).check();
}

const bookedResponse = (date: string) => ({
  ok: true,
  booking: {
    reference: "AB12CD34",
    serviceName: "Panchakarma",
    startsAt: `${date}T03:30:00Z`,
    endsAt: `${date}T04:30:00Z`,
    pricePaise: 150000,
  },
});

test.describe("booking rules", () => {
  const valid = () => ({
    serviceSlug: "ayurveda",
    date: inThreeDays(),
    startsAt: `${inThreeDays()}T03:30:00Z`,
    name: "Test Member",
    phone: "9876543210",
    consent: true,
    idempotencyKey: crypto.randomUUID(),
  });

  test("phone numbers normalise to +91XXXXXXXXXX", () => {
    for (const input of ["9876543210", "+91 98765 43210", "+91-98765-43210", "+919876543210"]) {
      expect(normaliseIndianMobile(input), input).toBe("+919876543210");
    }
    for (const input of ["5876543210", "987654321", "+44 7700 900123", "98765abcde"]) {
      expect(normaliseIndianMobile(input), input).toBeNull();
    }
    const parsed = bookingRequestSchema.safeParse({ ...valid(), phone: "+91 98765-43210" });
    expect(parsed.success && parsed.data.phone).toBe("+919876543210");
  });

  test("the date must fall between today and 60 days ahead (clinic time)", () => {
    const { min, max } = bookingDateRange();
    const parse = (date: string) => bookingRequestSchema.safeParse({ ...valid(), date }).success;
    expect(parse(min)).toBe(true);
    expect(parse(max)).toBe(true);
    expect(parse(addDays(min, -1))).toBe(false);
    expect(parse(addDays(max, 1))).toBe(false);
    expect(parse("2026-02-30")).toBe(false);
  });

  test("consent must be exactly true and the idempotency key a uuid", () => {
    expect(bookingRequestSchema.safeParse(valid()).success).toBe(true);
    for (const consent of [false, "true", 1, undefined]) {
      expect(bookingRequestSchema.safeParse({ ...valid(), consent }).success, String(consent)).toBe(
        false,
      );
    }
    expect(bookingRequestSchema.safeParse({ ...valid(), idempotencyKey: "abc" }).success).toBe(
      false,
    );
    expect(bookingRequestSchema.safeParse({ ...valid(), notes: "x".repeat(501) }).success).toBe(
      false,
    );
    expect(bookingRequestSchema.safeParse({ ...valid(), email: "" }).success).toBe(true);
    expect(bookingRequestSchema.safeParse({ ...valid(), email: "nope" }).success).toBe(false);
  });
});

test.describe("/book for guests", () => {
  test("opens without an account, preselects ?service and shows the price payable at the clinic", async ({
    page,
  }) => {
    await open(page, "?service=panchakarma");
    await expect(page).toHaveURL(/\/book\?service=panchakarma$/);
    await expect(page.getByLabel("Service")).toHaveValue("panchakarma");
    await expect(page.getByText("₹1,500 · Payable at the clinic · 60 minutes")).toBeVisible();
    await expect(page.getByLabel("Full Name")).toHaveValue("");
    await expect(page.getByLabel("Anything we should know (optional)")).toBeVisible();
    await expect(
      page.getByText("Please don't include medical history.", { exact: false }),
    ).toBeVisible();
    await expect(
      page
        .getByRole("checkbox", { name: CONSENT })
        .locator("xpath=ancestor::label")
        .getByRole("link"),
    ).toHaveAttribute("href", "/privacy-policy");
  });

  test("ignores an unknown service and a date out of range", async ({ page }) => {
    await open(page, `?service=not-a-service&date=${addDays(clinicToday(), 200)}`);
    await expect(page.getByLabel("Service")).toHaveValue("");
    await expect(page.getByLabel("Date")).toHaveValue("");
    await expect(
      page.getByText("Choose a service and date to see the available times."),
    ).toBeVisible();
  });

  test("shows the slots for the day and books, then confirms in IST with the amount due", async ({
    page,
  }) => {
    let body: Record<string, unknown> = {};
    await page.route("**/api/book", (route) => {
      body = route.request().postDataJSON();
      return route.fulfill({ status: 201, json: bookedResponse(inThreeDays()) });
    });
    await open(page, "?service=panchakarma");

    await page.getByRole("button", { name: "Book consultation" }).click();
    await expect(page.getByText("Please choose a date", { exact: true })).toBeVisible();
    await expect(page.getByText("Please enter your full name")).toBeVisible();
    await expect(page.getByText("Please enter a 10-digit Indian mobile number")).toBeVisible();
    await expect(page.getByText("Please tick the box to let us use your details")).toBeVisible();

    await fillGuest(page);
    await page.getByLabel("Anything we should know").fill("I'd prefer Hindi.");
    await page.getByRole("button", { name: "Book consultation" }).click();

    const status = page.getByRole("status");
    await expect(status).toContainText("You're booked");
    await expect(status).toContainText("AB12CD34");
    await expect(status).toContainText("Panchakarma");
    await expect(status).toContainText(`${formatClinicDay(inThreeDays())}, 9:00 am`);
    await expect(status).toContainText("₹1,500");
    // Guests have no profile to go to.
    await expect(status.getByRole("link", { name: "See your bookings" })).toHaveCount(0);

    expect(body).toEqual({
      serviceSlug: "panchakarma",
      date: inThreeDays(),
      startsAt: `${inThreeDays()}T03:30:00Z`,
      name: "Asha Guest",
      phone: "+919876543210",
      email: "asha@example.com",
      notes: "I'd prefer Hindi.",
      consent: true,
      website: "",
      idempotencyKey: expect.stringMatching(UUID),
    });
  });

  test("a taken slot keeps the details, reloads the day's slots and uses a new key", async ({
    page,
  }) => {
    const availability: string[] = [];
    page.on("request", (request) => {
      if (request.url().includes("/api/availability")) availability.push(request.url());
    });
    const keys: string[] = [];
    await page.route("**/api/book", (route) => {
      keys.push(route.request().postDataJSON().idempotencyKey);
      return keys.length === 1
        ? route.fulfill({
            status: 409,
            json: {
              ok: false,
              code: "SLOT_TAKEN",
              message: "That slot was just taken. Please pick another time.",
            },
          })
        : route.fulfill({ status: 201, json: bookedResponse(inThreeDays()) });
    });
    await open(page, "?service=panchakarma");
    await fillGuest(page);
    await expect.poll(() => availability.length).toBe(1);
    await page.getByRole("button", { name: "Book consultation" }).click();

    await expect(page.locator("form [role='alert']")).toContainText(
      "That slot was just taken. Please pick another time.",
    );
    await expect.poll(() => availability.length).toBe(2);
    await expect(page.getByLabel("Full Name")).toHaveValue("Asha Guest");
    await expect(page.getByLabel("Mobile number")).toHaveValue("98765 43210");
    await expect(page.getByRole("radio", { name: "9:00 am" })).not.toBeChecked();

    await page.getByRole("radio", { name: "9:45 am" }).check();
    await page.getByRole("button", { name: "Book consultation" }).click();
    await expect(page.getByRole("status")).toContainText("You're booked");
    expect(keys).toHaveLength(2);
    expect(keys[1]).not.toBe(keys[0]);
  });

  test("a retry after a network failure reuses the same idempotency key", async ({ page }) => {
    const keys: string[] = [];
    await page.route("**/api/book", (route) => {
      keys.push(route.request().postDataJSON().idempotencyKey);
      return keys.length === 1
        ? route.abort("failed")
        : route.fulfill({ status: 201, json: bookedResponse(inThreeDays()) });
    });
    await open(page, "?service=panchakarma");
    await fillGuest(page);
    await page.getByRole("button", { name: "Book consultation" }).click();
    await expect(page.locator("form [role='alert']")).toContainText("Check your connection");
    await page.getByRole("button", { name: "Book consultation" }).click();
    await expect(page.getByRole("status")).toContainText("You're booked");
    expect(keys).toHaveLength(2);
    expect(keys[1]).toBe(keys[0]);
  });

  test("the button is disabled while a booking is in flight", async ({ page }) => {
    const posts: Request[] = [];
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route("**/api/book", async (route) => {
      posts.push(route.request());
      await held;
      await route.fulfill({ status: 201, json: bookedResponse(inThreeDays()) });
    });
    await open(page, "?service=panchakarma");
    await fillGuest(page);
    const submit = page.getByRole("button", { name: "Book consultation" });
    await submit.click();
    await expect(page.getByRole("button", { name: "Booking…" })).toBeDisabled();
    await page.getByRole("button", { name: "Booking…" }).click({ force: true });
    release();
    await expect(page.getByRole("status")).toContainText("You're booked");
    expect(posts).toHaveLength(1);
  });

  const failures = [
    { status: 429, code: "too_many_upcoming", text: "You already have 2 upcoming bookings" },
    { status: 429, code: "too_many_today", text: "several bookings today" },
    { status: 500, code: undefined, text: "We couldn't book your consultation" },
  ];
  for (const failure of failures) {
    test(`shows the ${failure.code ?? "server error"} message`, async ({ page }) => {
      await page.route("**/api/book", (route) =>
        route.fulfill({
          status: failure.status,
          json: { ok: false, code: failure.code, message: "server text" },
        }),
      );
      await open(page, "?service=ayurveda");
      await fillGuest(page);
      await page.getByRole("button", { name: "Book consultation" }).click();
      await expect(page.locator("form [role='alert']")).toContainText(failure.text);
      await expect(page.getByRole("button", { name: "Book consultation" })).toBeEnabled();
    });
  }
});

test.describe("/book signed in", () => {
  test("prefills name, email and phone from the profile", async ({ page, context, baseURL }) => {
    const user = newTestUser();
    // A member without consent to the Terms can still book: /book has no member gate.
    await seedMember(user, { consent: "none" });
    await signIn(context, baseURL!, user);
    await page.route("**/api/book", (route) =>
      route.fulfill({ status: 201, json: bookedResponse(inThreeDays()) }),
    );
    await open(page, "?service=ayurveda");
    await expect(page).toHaveURL(/\/book\?service=ayurveda$/);
    await expect(page.getByLabel("Full Name")).toHaveValue("Test Member");
    await expect(page.getByLabel("Email")).toHaveValue(user.email);
    await expect(page.getByLabel("Mobile number")).toHaveValue("+919876543210");

    await page.getByLabel("Date").fill(inThreeDays());
    await page.getByRole("radio", { name: "9:45 am" }).check();
    await page.getByRole("checkbox", { name: CONSENT }).check();
    await page.getByRole("button", { name: "Book consultation" }).click();
    await expect(
      page.getByRole("status").getByRole("link", { name: "See your bookings" }),
    ).toHaveAttribute("href", "/profile");
  });
});

test.describe("service page booking card", () => {
  for (const service of SERVICES) {
    test(`/${service.slug} goes to /book?service=${service.slug}`, async ({ page }) => {
      const posts: string[] = [];
      page.on("request", (request) => {
        if (request.method() !== "GET") posts.push(request.url());
      });
      await page.goto(`/${service.slug}`);
      // Scoped to <main>: while the page streams in, React holds a hidden copy outside it.
      const card = page.locator("main #book");
      await expect(card.getByRole("heading", { name: `Book ${service.name}` })).toBeVisible();
      await card.getByRole("button", { name: "Continue to booking" }).click();
      await expect(page).toHaveURL(new RegExp(`/book\\?service=${service.slug}$`));
      await expect(
        page.getByRole("heading", { level: 1, name: "Book a consultation" }),
      ).toBeVisible();
      expect(posts).toEqual([]);
    });
  }

  test("a chosen date is passed on and preselected", async ({ page }) => {
    await page.goto("/ayurveda");
    const date = page.locator("main #book").getByLabel("Preferred date");
    const { min, max } = bookingDateRange();
    await expect(date).toHaveAttribute("min", min);
    await expect(date).toHaveAttribute("max", max);
    const chosen = addDays(clinicToday(), 10);
    await date.fill(chosen);
    await page.getByRole("button", { name: "Continue to booking" }).click();
    await expect(page).toHaveURL(new RegExp(`/book\\?service=ayurveda&date=${chosen}$`));
    await expect(page.getByLabel("Service")).toHaveValue("ayurveda");
    await expect(page.getByLabel("Date")).toHaveValue(chosen);
    await expect(page.getByRole("radio", { name: "9:00 am" })).toBeVisible();
  });
});
