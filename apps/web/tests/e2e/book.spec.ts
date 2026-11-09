import { readFile } from "node:fs/promises";
import { expect, test, type BrowserContext, type Page, type Request } from "./support/browser";
import {
  addDays,
  clinicToday,
  formatClinicDay,
  formatClinicDayChip,
  formatClinicWeekday,
} from "@ayurshuddhi/shared/dates";
import { bookingDateRange, bookingRequestSchema } from "@ayurshuddhi/shared/schemas/bookingRequest";
import { normaliseIndianMobile } from "@ayurshuddhi/shared/schemas/phone";
import { SERVICES } from "@ayurshuddhi/shared/services";
import { mockAvailability, tomorrow } from "./support/availability";
import { seedMember } from "./support/db";
import { newTestUser, signIn } from "./support/session";
import { TURNSTILE_TOKEN } from "./support/turnstile";

// The server's Supabase Auth is the local mock and its database the throwaway local Postgres
// (tests/e2e/support), seeded with the services "ayurveda" (45 min) and "panchakarma" (60 min).
// Here both availability endpoints and POST /api/book are mocked; book-api.spec.ts sends real
// bookings to the test database. Only signed-in members with a complete profile (name + phone) can
// book: logged out, /book shows the member gate in place of the form.

const CONSENT = /^I agree that AyurshuddhiWellness may use these details/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
/** "Thu 22 Oct 2026, 9:00 – 9:45 AM" for tomorrow's first mocked slot. */
const whenTomorrow = () =>
  `${formatClinicWeekday(tomorrow())} ${formatClinicDay(tomorrow())}, 9:00 – 9:45 AM`;

/** The visible <main>: while the page streams in, React keeps a hidden copy of it. */
const main = (page: Page) => page.getByRole("main");

async function open(page: Page, query = "") {
  await page.goto(`/book${query}`);
  await expect(
    main(page).getByRole("heading", { level: 1, name: "Book a consultation" }),
  ).toBeVisible();
}

/** A member with a complete profile (name, phone, current consent), signed in on `context`. */
async function signedInMember(context: BrowserContext, baseURL: string | undefined) {
  const user = newTestUser();
  await seedMember(user);
  await signIn(context, baseURL!, user);
  return user;
}

/** Takes 9:00 AM on the preselected day (tomorrow) and ticks the consent box. */
async function fillBooking(page: Page) {
  await main(page).getByText("9:00 AM", { exact: true }).click();
  await main(page).getByText(CONSENT).click();
  // The submit button waits for the bot check; click only once it has passed.
  await expect(main(page).locator("input[name='turnstileToken']")).not.toHaveValue("");
}

/**
 * Clicks "Book consultation" once the bot check has passed. The site scrolls smoothly, and the
 * button waits for a new token after every submit, so scroll it into view instantly first:
 * otherwise Playwright can click while the page is still moving and miss the button.
 */
async function submitBooking(page: Page) {
  const button = main(page).getByRole("button", { name: "Book consultation" });
  await expect(button).toBeEnabled();
  await button.evaluate((element) =>
    element.scrollIntoView({ behavior: "instant", block: "center" }),
  );
  await button.click();
}

const bookedResponse = () => ({
  ok: true,
  booking: {
    reference: "AB12CD34",
    serviceName: "Panchakarma",
    startsAt: `${tomorrow()}T03:30:00Z`,
    endsAt: `${tomorrow()}T04:15:00Z`,
  },
});

test.describe("booking rules", () => {
  const valid = () => ({
    serviceSlug: "ayurveda",
    date: tomorrow(),
    startsAt: `${tomorrow()}T03:30:00Z`,
    consent: true,
    idempotencyKey: crypto.randomUUID(),
    turnstileToken: TURNSTILE_TOKEN,
  });

  test("phone numbers normalise to +91XXXXXXXXXX", () => {
    for (const input of ["9876543210", "+91 98765 43210", "+91-98765-43210", "+919876543210"]) {
      expect(normaliseIndianMobile(input), input).toBe("+919876543210");
    }
    for (const input of ["5876543210", "987654321", "+44 7700 900123", "98765abcde"]) {
      expect(normaliseIndianMobile(input), input).toBeNull();
    }
  });

  test("name, phone and email are not part of a booking request", () => {
    const parsed = bookingRequestSchema.safeParse({
      ...valid(),
      name: "Someone Else",
      phone: "9876543210",
      email: "someone@example.com",
    });
    expect(parsed.success).toBe(true);
    expect(parsed.success && "name" in parsed.data).toBe(false);
    expect(parsed.success && "phone" in parsed.data).toBe(false);
    expect(parsed.success && "email" in parsed.data).toBe(false);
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
  });
});

test.describe("/book logged out", () => {
  const gate = "You need to be a registered user to book a consultation.";

  test("shows the member gate instead of the form, and asks for no availability or booking", async ({
    page,
  }) => {
    const calls: string[] = [];
    page.on("request", (request) => {
      // (The nav asks /api/me who is signed in on every page; that is not the form.)
      const { pathname } = new URL(request.url());
      if (/^\/api\/(availability|book)/.test(pathname)) calls.push(request.url());
    });
    await open(page, "?service=panchakarma");
    await expect(main(page).getByRole("alert")).toContainText(gate);
    await expect(main(page).getByLabel("Service")).toHaveCount(0);
    await expect(main(page).getByRole("button", { name: "Book consultation" })).toHaveCount(0);
    await expect(main(page).locator("input[name='turnstileToken']")).toHaveCount(0);
    expect(calls).toEqual([]);
  });

  test("a session whose email is not confirmed sees the gate too", async ({
    page,
    context,
    baseURL,
  }) => {
    const user = newTestUser({ emailConfirmed: false });
    await seedMember(user);
    await signIn(context, baseURL!, user);
    await open(page, "?service=panchakarma");
    await expect(main(page).getByRole("alert")).toContainText(gate);
    await expect(main(page).getByLabel("Service")).toHaveCount(0);
    await expect(main(page).getByRole("button", { name: "Book consultation" })).toHaveCount(0);
  });

  test("Log in and Create account return to /book with its query string", async ({ page }) => {
    const path = `/book?service=panchakarma&date=${tomorrow()}&utm_source=ad`;
    await open(page, path.slice("/book".length));
    const login = main(page).getByRole("link", { name: "Log in" });
    const signup = main(page).getByRole("link", { name: "Create account" });
    await expect(login).toHaveAttribute("href", `/login?next=${encodeURIComponent(path)}`);
    await expect(signup).toHaveAttribute("href", `/signup?next=${encodeURIComponent(path)}`);
    // The next param decodes to the whole path and query the visitor came with.
    const next = new URL((await login.getAttribute("href"))!, "http://localhost").searchParams.get(
      "next",
    );
    expect(next).toBe(path);

    await login.click();
    await expect(page).toHaveURL(
      (url) => url.pathname === "/login" && url.searchParams.get("next") === path,
    );
  });

  test("without a query string it returns to plain /book", async ({ page }) => {
    await open(page);
    await expect(main(page).getByRole("link", { name: "Log in" })).toHaveAttribute(
      "href",
      "/login?next=%2Fbook",
    );
  });
});

test.describe("/book with an incomplete profile", () => {
  const cases = [
    { name: "no phone", seed: { phone: null } },
    { name: "no name", seed: { fullName: null } },
    { name: "no consent to the Terms", seed: { consent: "none" as const } },
  ];
  for (const { name, seed } of cases) {
    test(`a member with ${name} is sent to finish the profile, then back here`, async ({
      page,
      context,
      baseURL,
    }) => {
      const user = newTestUser({ fullName: "fullName" in seed ? undefined : "Test Member" });
      await seedMember(user, seed);
      await signIn(context, baseURL!, user);
      await page.goto("/book?service=ayurveda");
      await expect(page).toHaveURL(
        (url) =>
          url.pathname === "/signup" &&
          url.searchParams.get("complete") === "1" &&
          url.searchParams.get("next") === "/book?service=ayurveda",
      );
      await expect(page.getByLabel("Service")).toHaveCount(0);
    });
  }
});

test.describe("/book for members", () => {
  test("shows the member's details read-only, preselects ?service and shows no price", async ({
    page,
    context,
    baseURL,
  }) => {
    const user = await signedInMember(context, baseURL);
    await mockAvailability(page);
    await open(page, "?service=panchakarma");
    await expect(page).toHaveURL(/\/book\?service=panchakarma$/);
    await expect(main(page).getByLabel("Service")).toHaveValue("panchakarma");
    await expect(main(page)).toContainText("Free online booking");
    await expect(main(page)).not.toContainText("₹");
    await expect(main(page)).not.toContainText(/payable/i);

    // Name, phone and email come from the profile: shown, never typed.
    const who = main(page).getByRole("group", { name: "Booking for" });
    await expect(who).toContainText("Test Member");
    await expect(who).toContainText("+91 98765 43210");
    await expect(who).toContainText(user.email);
    await expect(who.getByRole("link", { name: "Update your profile" })).toHaveAttribute(
      "href",
      "/profile",
    );
    await expect(
      main(page).locator("input[name='name'], input[name='phone'], input[name='email']"),
    ).toHaveCount(0);
    await expect(main(page).getByLabel("Full Name")).toHaveCount(0);
    await expect(main(page).getByLabel("Mobile number")).toHaveCount(0);

    await expect(main(page).getByLabel("Anything we should know (optional)")).toBeVisible();
    await expect(main(page).getByText(CONSENT).getByRole("link")).toHaveAttribute(
      "href",
      "/privacy-policy",
    );
  });

  test("offers the next 14 days: closed days are disabled, the earliest open day is chosen", async ({
    page,
    context,
    baseURL,
  }) => {
    await signedInMember(context, baseURL);
    await mockAvailability(page);
    await open(page, "?service=ayurveda");
    const days = main(page).getByRole("group", { name: "Date" }).getByRole("radio");
    await expect(days).toHaveCount(14);
    const today = main(page).getByRole("radio", {
      name: `${formatClinicDayChip(clinicToday())} Unavailable`,
    });
    await expect(today).toBeDisabled();
    await expect(
      main(page).getByRole("radio", { name: formatClinicDayChip(tomorrow()), exact: true }),
    ).toBeChecked();
    const other = main(page).getByLabel("Other date");
    await expect(other).toHaveValue(tomorrow());
    const { min, max } = bookingDateRange();
    await expect(other).toHaveAttribute("min", min);
    await expect(other).toHaveAttribute("max", max);
    await expect(main(page).getByText("9:00 AM", { exact: true })).toBeVisible();
  });

  test("a day with no times left says so and gives the clinic's number", async ({
    page,
    context,
    baseURL,
  }) => {
    await signedInMember(context, baseURL);
    const full = addDays(clinicToday(), 20);
    await mockAvailability(page, [full]);
    await open(page, "?service=ayurveda");
    await expect(main(page).getByText("9:00 AM", { exact: true })).toBeVisible();
    await main(page).getByLabel("Other date").fill(full);
    await expect(main(page)).toContainText("No times left on this day.");
    await expect(main(page).getByRole("link", { name: "+91 8510049114" }).first()).toHaveAttribute(
      "href",
      "tel:+918510049114",
    );
  });

  test("ignores an unknown service and a date out of range", async ({ page, context, baseURL }) => {
    await signedInMember(context, baseURL);
    await mockAvailability(page);
    await open(page, `?service=not-a-service&date=${addDays(clinicToday(), 200)}`);
    await expect(main(page).getByLabel("Service")).toHaveValue("");
    await expect(main(page).getByLabel("Other date")).toHaveValue("");
    await expect(main(page).getByText("Choose a date to see the available times.")).toBeVisible();
  });

  test("books, summarises in IST, confirms with a copyable reference and a calendar file", async ({
    page,
    context,
    baseURL,
  }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    const user = await signedInMember(context, baseURL);
    await mockAvailability(page);
    let body: Record<string, unknown> = {};
    await page.route("**/api/book", (route) => {
      body = route.request().postDataJSON();
      return route.fulfill({ status: 201, json: bookedResponse() });
    });
    await open(page, "?service=panchakarma");

    // A failed submit marks the missing time and consent.
    await submitBooking(page);
    await expect(main(page).getByText("Please choose a time")).toBeVisible();
    await expect(
      main(page).getByText("Please tick the box to let us use your details"),
    ).toBeVisible();
    await main(page).getByText("9:00 AM", { exact: true }).click();
    await submitBooking(page);
    await expect(main(page).locator("#book-consent")).toBeFocused();

    await fillBooking(page);
    await main(page).getByLabel("Anything we should know").fill("I'd prefer Hindi.");
    await expect(main(page)).toContainText(`${whenTomorrow()} · Panchakarma`);
    await expect(main(page)).toContainText("To reschedule or cancel, call +91 8510049114.");
    await submitBooking(page);

    const status = main(page).getByRole("status");
    await expect(status).toContainText("You're booked");
    await expect(status).toContainText("AB12CD34");
    await expect(status).toContainText(`${whenTomorrow()} · Panchakarma`);
    await expect(status).not.toContainText("₹");
    await expect(status.getByRole("link", { name: "See your bookings" })).toHaveAttribute(
      "href",
      "/profile",
    );

    await status.getByRole("button", { name: "Copy your reference" }).click();
    await expect(status.getByRole("button", { name: "Copied" })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("AB12CD34");

    const [download] = await Promise.all([
      page.waitForEvent("download"),
      status.getByRole("button", { name: "Add to calendar" }).click(),
    ]);
    expect(download.suggestedFilename()).toBe("ayurshuddhi-AB12CD34.ics");
    const ics = await readFile(await download.path(), "utf8");
    const day = tomorrow().replaceAll("-", "");
    expect(ics).toContain(`DTSTART;TZID=Asia/Kolkata:${day}T090000`);
    expect(ics).toContain(`DTEND;TZID=Asia/Kolkata:${day}T094500`);
    expect(ics).toContain("TZOFFSETTO:+0530");
    expect(ics).toContain("SUMMARY:AyurShuddhi consultation");
    expect(ics).toContain("LOCATION:AyurshuddhiWellness\\, A-228 Sector 36\\, Greater Noida");
    // No personal data in a file that gets synced and shared.
    for (const personal of ["Test Member", "98765", user.email, "Hindi"]) {
      expect(ics).not.toContain(personal);
    }

    // The member's name, phone and email stay out of the request: the server reads the profile.
    expect(body).toEqual({
      serviceSlug: "panchakarma",
      date: tomorrow(),
      startsAt: `${tomorrow()}T03:30:00Z`,
      notes: "I'd prefer Hindi.",
      consent: true,
      website: "",
      turnstileToken: TURNSTILE_TOKEN,
      idempotencyKey: expect.stringMatching(UUID),
    });
  });

  test("a taken slot keeps the notes, reloads the slots and uses a new key", async ({
    page,
    context,
    baseURL,
  }) => {
    await signedInMember(context, baseURL);
    const slotRequests = await mockAvailability(page);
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
        : route.fulfill({ status: 201, json: bookedResponse() });
    });
    await open(page, "?service=panchakarma");
    await fillBooking(page);
    await main(page).getByLabel("Anything we should know").fill("I'd prefer Hindi.");
    expect(slotRequests).toEqual([tomorrow()]);
    await submitBooking(page);

    await expect(main(page).locator("form [role='alert']")).toContainText(
      "That slot was just taken. Please pick another time.",
    );
    await expect.poll(() => slotRequests).toEqual([tomorrow(), tomorrow()]);
    await expect(main(page).getByLabel("Anything we should know")).toHaveValue("I'd prefer Hindi.");
    await expect(main(page).getByRole("group", { name: "Booking for" })).toContainText(
      "Test Member",
    );
    await expect(main(page).getByRole("radio", { name: "9:00 AM" })).not.toBeChecked();

    await main(page).getByText("9:45 AM", { exact: true }).click();
    await submitBooking(page);
    await expect(main(page).getByRole("status")).toContainText("You're booked");
    expect(keys).toHaveLength(2);
    expect(keys[1]).not.toBe(keys[0]);
  });

  test("a retry after a network failure reuses the same idempotency key", async ({
    page,
    context,
    baseURL,
  }) => {
    await signedInMember(context, baseURL);
    await mockAvailability(page);
    const keys: string[] = [];
    await page.route("**/api/book", (route) => {
      keys.push(route.request().postDataJSON().idempotencyKey);
      return keys.length === 1
        ? route.abort("failed")
        : route.fulfill({ status: 201, json: bookedResponse() });
    });
    await open(page, "?service=panchakarma");
    await fillBooking(page);
    await submitBooking(page);
    await expect(main(page).locator("form [role='alert']")).toContainText("Check your connection");
    await submitBooking(page);
    await expect(main(page).getByRole("status")).toContainText("You're booked");
    expect(keys).toHaveLength(2);
    expect(keys[1]).toBe(keys[0]);
  });

  test("the button is disabled while a booking is in flight", async ({
    page,
    context,
    baseURL,
  }) => {
    await signedInMember(context, baseURL);
    await mockAvailability(page);
    const posts: Request[] = [];
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route("**/api/book", async (route) => {
      posts.push(route.request());
      await held;
      await route.fulfill({ status: 201, json: bookedResponse() });
    });
    await open(page, "?service=panchakarma");
    await fillBooking(page);
    await submitBooking(page);
    const sending = main(page).getByRole("button", { name: "Booking…" });
    await expect(sending).toBeDisabled();
    await sending.click({ force: true });
    release();
    await expect(main(page).getByRole("status")).toContainText("You're booked");
    expect(posts).toHaveLength(1);
  });

  const failures = [
    { status: 429, code: "too_many_upcoming", text: "You already have 2 upcoming bookings" },
    { status: 429, code: "too_many_today", text: "several bookings today" },
    { status: 500, code: undefined, text: "We couldn't book your consultation" },
  ];
  for (const failure of failures) {
    test(`shows the ${failure.code ?? "server error"} message`, async ({
      page,
      context,
      baseURL,
    }) => {
      await signedInMember(context, baseURL);
      await mockAvailability(page);
      await page.route("**/api/book", (route) =>
        route.fulfill({
          status: failure.status,
          json: { ok: false, code: failure.code, message: "server text" },
        }),
      );
      await open(page, "?service=ayurveda");
      await fillBooking(page);
      await submitBooking(page);
      await expect(main(page).locator("form [role='alert']")).toContainText(failure.text);
      await expect(main(page).getByRole("button", { name: "Book consultation" })).toBeEnabled();
    });
  }

  test("a session that has ended says to log in, with a link back to this booking", async ({
    page,
    context,
    baseURL,
  }) => {
    await signedInMember(context, baseURL);
    await mockAvailability(page);
    const query = `?service=ayurveda&date=${tomorrow()}`;
    await page.route("**/api/book", (route) =>
      route.fulfill({
        status: 401,
        json: { ok: false, code: "unauthorized", message: "Please log in to book a consultation." },
      }),
    );
    await open(page, query);
    await fillBooking(page);
    await submitBooking(page);
    const alert = main(page).locator("form [role='alert']");
    await expect(alert).toContainText("Please log in to book your consultation.");
    await expect(alert.getByRole("link", { name: "Log in" })).toHaveAttribute(
      "href",
      `/login?next=${encodeURIComponent(`/book${query}`)}`,
    );
  });

  test("a profile the server won't book for shows its message and a link to finish it, then return", async ({
    page,
    context,
    baseURL,
  }) => {
    await signedInMember(context, baseURL);
    await mockAvailability(page);
    const query = `?service=ayurveda&date=${tomorrow()}`;
    await page.route("**/api/book", (route) =>
      route.fulfill({
        status: 403,
        json: {
          ok: false,
          code: "profile_incomplete",
          message: "Please finish your profile before booking.",
        },
      }),
    );
    await open(page, query);
    await fillBooking(page);
    await submitBooking(page);
    const alert = main(page).locator("form [role='alert']");
    await expect(alert).toContainText("Please finish your profile before booking.");
    await expect(alert.getByRole("link", { name: "Complete your profile" })).toHaveAttribute(
      "href",
      `/signup?complete=1&next=${encodeURIComponent(`/book${query}`)}`,
    );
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
      const card = main(page).locator("#book");
      await expect(card.getByRole("heading", { name: `Book ${service.name}` })).toBeVisible();
      await card.getByRole("button", { name: "Continue to booking" }).click();
      await expect(page).toHaveURL(new RegExp(`/book\\?service=${service.slug}$`));
      await expect(
        main(page).getByRole("heading", { level: 1, name: "Book a consultation" }),
      ).toBeVisible();
      expect(posts).toEqual([]);
    });
  }

  test("a chosen date is passed on and preselected", async ({ page, context, baseURL }) => {
    await signedInMember(context, baseURL);
    await mockAvailability(page);
    await page.goto("/ayurveda");
    const date = main(page).locator("#book").getByLabel("Preferred date");
    const { min, max } = bookingDateRange();
    await expect(date).toHaveAttribute("min", min);
    await expect(date).toHaveAttribute("max", max);
    const chosen = addDays(clinicToday(), 10);
    await date.fill(chosen);
    await main(page).getByRole("button", { name: "Continue to booking" }).click();
    await expect(page).toHaveURL(new RegExp(`/book\\?service=ayurveda&date=${chosen}$`));
    await expect(main(page).getByLabel("Service")).toHaveValue("ayurveda");
    await expect(main(page).getByLabel("Other date")).toHaveValue(chosen);
    await expect(
      main(page).getByRole("radio", { name: formatClinicDayChip(chosen), exact: true }),
    ).toBeChecked();
    await expect(main(page).getByText("9:00 AM", { exact: true })).toBeVisible();
  });
});
