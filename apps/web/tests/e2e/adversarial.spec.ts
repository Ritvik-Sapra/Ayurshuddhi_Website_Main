import { addDays, clinicToday } from "@ayurshuddhi/shared/dates";
import { safeNextPath } from "@ayurshuddhi/shared/safeNextPath";
import { mockAvailability, tomorrow } from "./support/availability";
import { seedMember } from "./support/db";
import { newTestUser, signIn } from "./support/session";
import { expect, test, type BrowserContext, type Locator, type Page } from "./support/browser";

/**
 * Adversarial tests: hammer the UI the way impatient people, odd devices and hostile URLs do,
 * and check the app ends up in a consistent, usable state rather than a stuck or broken one.
 */

/** Longest menu sequence (open, or link close) plus headroom. */
const SETTLE_MS = 2500;

const ROUTES = [
  "/",
  "/ayurveda",
  "/panchakarma",
  "/services",
  "/about",
  "/blogs/dinacharya-daily-routine",
  "/contact",
  "/privacy-policy",
  "/terms",
  "/maintenance",
  "/this-page-does-not-exist",
];

const trigger = (page: Page) => page.getByRole("button", { name: "Open menu" });
const menu = (page: Page) => page.locator("#site-menu");
const LOGO_NAME = "AyurshuddhiWellness home";

/** Records uncaught exceptions and console errors (other than expected 4xx resource logs). */
function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() !== "error") return;
    if (/Failed to load resource: the server responded with a status of 4\d\d/.test(message.text()))
      return;
    errors.push(`console: ${message.text()}`);
  });
  return errors;
}

async function menuState(page: Page) {
  return page.evaluate(() => {
    const dialog = document.getElementById("site-menu") as HTMLDialogElement;
    const button = document.querySelector('button[aria-label="Open menu"]') as HTMLElement;
    const icon = button.querySelector("svg") as SVGElement;
    const root = document.documentElement;
    return {
      open: dialog.open,
      expanded: button.getAttribute("aria-expanded"),
      iconVisible: getComputedStyle(icon).visibility === "visible",
      scrollLocked: getComputedStyle(root).overflow === "hidden",
      sbwSet: root.style.getPropertyValue("--sbw") !== "",
    };
  });
}

/** After any amount of abuse, the menu's DOM, ARIA and scroll-lock state must agree. */
async function expectMenuConsistent(page: Page) {
  await page.waitForTimeout(SETTLE_MS);
  await expect(async () => {
    const state = await menuState(page);
    if (state.open) {
      expect(state).toEqual({
        open: true,
        expanded: "true",
        iconVisible: false,
        scrollLocked: true,
        sbwSet: true,
      });
    } else {
      expect(state).toEqual({
        open: false,
        expanded: "false",
        iconVisible: true,
        scrollLocked: false,
        sbwSet: false,
      });
    }
  }).toPass({ timeout: 8000 });
}

/** A full, clean open/close cycle still works and every link ends up fully visible. */
async function expectMenuWorks(page: Page) {
  if ((await menuState(page)).open) {
    await page.keyboard.press("Escape");
  }
  await trigger(page).click();
  await expect(menu(page)).toBeVisible();
  await page.waitForTimeout(SETTLE_MS);
  // The main pages, the booking button and the signed-out account links are all there.
  for (const name of [
    "Home",
    "About us",
    "Blogs",
    "Contact",
    "Book a consultation",
    "Log in",
    "Create account",
  ]) {
    await expect(menu(page).getByRole("link", { name, exact: false }).first()).toBeVisible();
  }
  await expect(menu(page).getByText("Services", { exact: true }).first()).toBeVisible();
  // Everything that drops in has finished.
  for (const item of await menu(page).locator(".rm-link").all()) {
    await expect(item).toHaveCSS("opacity", "1");
  }
  await page.getByRole("button", { name: "Close menu" }).click();
  await expect(menu(page)).toBeHidden();
  await expect(trigger(page)).toBeFocused();
  await expectMenuConsistent(page);
}

async function center(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error("element has no box");
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

function intersects(
  a: { x: number; y: number; width: number; height: number },
  b: { x: number; y: number; width: number; height: number },
) {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

test.describe("rapid state changes: menu", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/about");
  });

  test("triple-clicking the menu button leaves a consistent, working menu", async ({ page }) => {
    const errors = watchErrors(page);
    await trigger(page).click({ clickCount: 3 });
    await expectMenuConsistent(page);
    await expectMenuWorks(page);
    expect(errors).toEqual([]);
  });

  test("hammering the menu button at random intervals cannot desync it", async ({ page }) => {
    const errors = watchErrors(page);
    const { x, y } = await center(trigger(page));
    // The X sits exactly where the menu button is, so these alternate open / close / mid-animation.
    for (const gap of [0, 20, 40, 80, 0, 120, 10, 200, 0, 60, 300, 30, 0, 90]) {
      await page.mouse.click(x, y);
      await page.waitForTimeout(gap);
    }
    await expectMenuConsistent(page);
    await expectMenuWorks(page);
    expect(errors).toEqual([]);
  });

  test("Escape mid-animation, repeatedly, never strands the menu", async ({ page }) => {
    const errors = watchErrors(page);
    const { x, y } = await center(trigger(page));
    for (const delay of [50, 150, 400, 750, 900, 1200]) {
      await page.mouse.click(x, y);
      await page.waitForTimeout(delay);
      await page.keyboard.press("Escape");
    }
    await expectMenuConsistent(page);
    await expectMenuWorks(page);
    expect(errors).toEqual([]);
  });

  test("double-clicking a menu link navigates once and closes cleanly", async ({ page }) => {
    const errors = watchErrors(page);
    await trigger(page).click();
    await page.waitForTimeout(SETTLE_MS);
    await menu(page).getByRole("link", { name: "Contact" }).first().dblclick();
    await expect(page).toHaveURL(/\/contact$/);
    await expectMenuConsistent(page);
    expect((await menuState(page)).open).toBe(false);
    await expectMenuWorks(page);
    expect(errors).toEqual([]);
  });

  test("Escape during a link's closing sequence, then reopening, shows the full menu", async ({
    page,
  }) => {
    await trigger(page).click();
    await page.waitForTimeout(SETTLE_MS);
    await menu(page).getByRole("link", { name: "About us" }).click();
    await page.waitForTimeout(150);
    await page.keyboard.press("Escape");
    await expect(page).toHaveURL(/\/about$/);
    await expectMenuConsistent(page);
    await expectMenuWorks(page);
  });

  for (const [from, to] of [
    [
      { width: 390, height: 844 },
      { width: 1280, height: 800 },
    ],
    [
      { width: 1280, height: 800 },
      { width: 390, height: 844 },
    ],
  ] as const) {
    test(`resizing ${from.width}px -> ${to.width}px while open keeps the screen covered`, async ({
      page,
    }) => {
      await page.setViewportSize(from);
      await page.goto("/about");
      await trigger(page).click();
      await page.waitForTimeout(SETTLE_MS);
      await page.setViewportSize(to);
      await page.waitForTimeout(500);

      const geometry = await page.evaluate(() => {
        const bg = document.querySelector("#site-menu .rm-bg") as HTMLElement;
        const match = /circle\(([\d.]+)px at ([\d.]+)px ([\d.]+)px\)/.exec(
          getComputedStyle(bg).clipPath,
        );
        const button = document
          .querySelector('button[aria-label="Open menu"]')!
          .getBoundingClientRect();
        return {
          circle: match ? { r: +match[1], x: +match[2], y: +match[3] } : null,
          button: { x: button.left + button.width / 2, y: button.top + button.height / 2 },
          width: window.innerWidth,
          height: window.innerHeight,
        };
      });
      expect(geometry.circle).not.toBeNull();
      const { r, x, y } = geometry.circle!;
      // The green circle still reaches every corner of the new viewport...
      for (const [cx, cy] of [
        [0, 0],
        [geometry.width, 0],
        [0, geometry.height],
        [geometry.width, geometry.height],
      ]) {
        expect(Math.hypot(cx - x, cy - y)).toBeLessThanOrEqual(r);
      }
      // ...and is still centred on the menu button, so closing shrinks back into it.
      expect(Math.abs(x - geometry.button.x)).toBeLessThanOrEqual(1);
      expect(Math.abs(y - geometry.button.y)).toBeLessThanOrEqual(1);

      await page.getByRole("button", { name: "Close menu" }).click();
      await expectMenuConsistent(page);
      expect((await menuState(page)).open).toBe(false);
    });
  }
});

test.describe("viewport extremes", () => {
  for (const viewport of [
    { width: 320, height: 568 },
    { width: 568, height: 320 },
  ]) {
    test(`every menu link is reachable and unobstructed at ${viewport.width}x${viewport.height}`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await page.goto("/about");
      await trigger(page).click();
      await page.waitForTimeout(SETTLE_MS);

      const close = page.getByRole("button", { name: "Close menu" });
      const logo = menu(page).getByRole("link", { name: LOGO_NAME });
      const chrome = await Promise.all([close, logo].map((l) => l.boundingBox()));

      // The links and buttons in the list, plus the booking and contact block under it.
      for (const link of await menu(page)
        .locator("nav a, nav button, .rm-chrome a, .rm-chrome button")
        .all()) {
        await link.scrollIntoViewIfNeeded();
        const box = await link.boundingBox();
        expect(box, await link.innerText()).not.toBeNull();
        // Fully on screen...
        expect(box!.y).toBeGreaterThanOrEqual(0);
        expect(box!.y + box!.height).toBeLessThanOrEqual(viewport.height);
        expect(box!.x).toBeGreaterThanOrEqual(0);
        expect(box!.x + box!.width).toBeLessThanOrEqual(viewport.width);
        // ...not overlapping the logo or the X...
        for (const other of chrome) expect(intersects(box!, other!)).toBe(false);
        // ...and actually the thing that receives a click there.
        await link.click({ trial: true });
      }
    });
  }

  for (const path of ROUTES) {
    test(`no horizontal scroll or off-screen content at 320px on ${path}`, async ({ page }) => {
      const errors = watchErrors(page);
      await page.setViewportSize({ width: 320, height: 640 });
      await page.goto(path);
      // Not "networkidle": Cloudflare's widget on the forms keeps the network busy.
      await page.waitForLoadState("load");
      await page.waitForTimeout(800);

      const overflow = await page.evaluate(() => {
        const width = document.documentElement.clientWidth;
        const clips = (el: Element) => {
          for (
            let node = el.parentElement;
            node && node !== document.body;
            node = node.parentElement
          ) {
            const style = getComputedStyle(node);
            if (style.overflowX !== "visible") return true;
          }
          return false;
        };
        const offenders: string[] = [];
        for (const el of document.body.querySelectorAll("*")) {
          const rect = el.getBoundingClientRect();
          if (rect.width === 0 || rect.height === 0) continue;
          if (el.closest("dialog:not([open]), [aria-hidden='true'], .sr-only")) continue;
          if (rect.right > width + 1 && !clips(el)) {
            offenders.push(`${el.tagName.toLowerCase()}.${el.className}`.slice(0, 80));
          }
        }
        return {
          scrollWidth: document.documentElement.scrollWidth,
          width,
          offenders: offenders.slice(0, 5),
        };
      });
      expect(overflow.offenders).toEqual([]);
      expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.width);

      // The page heading never starts out hidden under the fixed nav chips.
      const heading = page.getByRole("heading", { level: 1 });
      await expect(heading).toBeVisible();
      const headingBox = await heading.boundingBox();
      for (const chip of [
        trigger(page),
        page.locator("header").getByRole("link", { name: LOGO_NAME }),
      ]) {
        expect(intersects(headingBox!, (await chip.boundingBox())!)).toBe(false);
      }
      expect(errors).toEqual([]);
    });
  }

  test("jumping to #book does not tuck the booking heading under the fixed nav", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    // A fresh load with the hash, as from a shared link.
    await page.goto("/ayurveda#book");
    // Scoped to <main>: while the page streams in, React holds a hidden copy outside it.
    const heading = page.locator("main #book-heading");
    await expect(heading).toBeInViewport();
    await page.waitForTimeout(800); // smooth scroll
    const headingBox = (await heading.boundingBox())!;
    // Layout box, not the painted one: the chips are hidden after a jump down, and hiding scales them.
    const chipBottom = await page
      .locator(".menu-trigger")
      .evaluate((el: HTMLElement) => el.offsetTop + el.offsetHeight);
    expect(headingBox.y).toBeGreaterThanOrEqual(chipBottom);
  });
});

test.describe("boundaries: hostile URLs", () => {
  const unpublished = "/blogs/ritucharya-seasonal-living";
  const notFound = [
    "/definitely-not-a-page",
    "/blogs/not-a-real-post",
    unpublished,
    "/ayurveda/extra/segments",
    "/100%25-natural",
    "/%",
    "/a%ZZb",
    "/%E0%A4",
    "/%E0%A4%86%E0%A4%AF%E0%A5%81%E0%A4%B0%E0%A5%8D%E0%A4%B5%E0%A5%87%E0%A4%A6",
    "/..%2F..%2Fetc%2Fpasswd",
    `/${"a".repeat(1500)}`,
  ];

  for (const path of notFound) {
    test(`unknown route ${path.slice(0, 40)} renders the branded 404`, async ({ page }) => {
      const errors = watchErrors(page);
      const response = await page.goto(path);
      expect(response?.status()).toBe(404);
      await expect(page.getByRole("heading", { level: 1 })).toContainText("Oops");
      // The nav still works on the 404 screen.
      await expectMenuWorks(page);
      expect(errors).toEqual([]);
    });
  }

  test("percent signs and broken escapes never cause a server error", async ({ request }) => {
    for (const path of ["/%", "/%25", "/blogs/%25", "/a%ZZb", "/%E0%A4", "/about%"]) {
      const response = await request.get(path);
      expect(response.status(), path).toBe(404);
    }
  });

  test("upper-case URLs redirect to the canonical lower-case page", async ({ page }) => {
    for (const [path, canonical] of [
      ["/AYURVEDA", "/ayurveda"],
      ["/About", "/about"],
      ["/Blogs/Dinacharya-Daily-Routine?ref=Flyer", "/blogs/dinacharya-daily-routine?ref=Flyer"],
    ]) {
      const response = await page.goto(path);
      expect(response?.status(), path).toBe(200);
      expect(new URL(page.url()).pathname + new URL(page.url()).search).toBe(canonical);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    }
    // Static files keep their exact names.
    const asset = await page.request.get("/brand/ayurshuddhi-logo-emblem.svg");
    expect(asset.status()).toBe(200);
  });

  test("script in query strings and hashes is never executed", async ({ page }) => {
    let dialogs = 0;
    page.on("dialog", async (dialog) => {
      dialogs += 1;
      await dialog.dismiss();
    });
    for (const path of [
      "/?q=<script>window.__xss=1</script>",
      `/blogs/dinacharya-daily-routine?x="><img src=x onerror="window.__xss=1">`,
      "/contact#<img src=x onerror=alert(1)>",
      "/ayurveda?service=javascript:alert(1)",
      // /book signed out: the query is echoed into the log-in and sign-up links' `next`.
      `/book?service=javascript:alert(1)&date="><img src=x onerror="window.__xss=1">`,
    ]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      expect(await page.evaluate(() => (window as { __xss?: number }).__xss)).toBeUndefined();
    }
    expect(dialogs).toBe(0);
  });

  test("a browser without IntersectionObserver still gets a working site", async ({ page }) => {
    await page.addInitScript(() => {
      // Some embedded web views and older browsers ship without it.
      delete (window as { IntersectionObserver?: unknown }).IntersectionObserver;
    });
    const errors = watchErrors(page);
    await page.goto("/about");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.mouse.wheel(0, 1500);
    // The nav chips hide while scrolling down and return on the first scroll up. Smooth scrolling
    // (Lenis) takes about two seconds to settle, and a wheel tick during it would still be heading down.
    await page.waitForTimeout(2500);
    await page.mouse.wheel(0, -100);
    await page.waitForTimeout(500);
    await expectMenuWorks(page);
    expect(errors).toEqual([]);
  });

  test("a browser without matchMedia gets the home page without the video", async ({ page }) => {
    await page.addInitScript(() => {
      delete (window as { matchMedia?: unknown }).matchMedia;
    });
    const errors = watchErrors(page);
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Rooted in ancient wisdom");
    await expect(page.locator("video")).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("an unexpected crash inside a page shows the branded error screen, not a blank page", async ({
    page,
  }) => {
    // A broken browser API (here matchMedia throwing, as some privacy extensions do) makes the
    // home page's video component throw while rendering.
    await page.addInitScript(() => {
      window.matchMedia = () => {
        throw new Error("matchMedia blocked");
      };
    });
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Something Went Wrong");
    await expect(page.getByRole("button", { name: "Try Again" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Back to Home" })).toBeVisible();
    // The root layout survived: the nav menu still works around the error screen.
    await expectMenuWorks(page);
  });
});

test.describe("boundaries: /book", () => {
  test("a hostile query string reaches the gate links only as data after /book", async ({
    page,
  }) => {
    // Repeated keys, escaped control characters, a backslash, and URLs in the values.
    await page.goto(
      "/book?service=//evil.com&date=%5Cevil.com&service=x%0d%0ay&next=https://evil.com&q=%2F%2Fevil.com",
    );
    const main = page.getByRole("main");
    const links = [
      main.getByRole("link", { name: "Log in" }),
      main.getByRole("link", { name: "Create account" }),
    ];
    for (const link of links) {
      const href = (await link.getAttribute("href"))!;
      const next = new URL(href, "https://site.test").searchParams.get("next")!;
      expect(next.startsWith("/book?"), href).toBe(true);
      // What log in / sign up would accept as `next`, unchanged, and still on this site.
      expect(safeNextPath(next), href).toBe(next);
      expect(new URL(next, "https://site.test").origin).toBe("https://site.test");
      // Every key survives, repeated ones included.
      expect(new URL(next, "https://site.test").searchParams.getAll("service")).toEqual([
        "//evil.com",
        "x\r\ny",
      ]);
    }
  });

  test("a member with a hostile or invalid query still gets a working form", async ({
    page,
    context,
    baseURL,
  }) => {
    const crashes: string[] = [];
    page.on("pageerror", (error) => crashes.push(error.message));
    const user = newTestUser();
    await seedMember(user);
    await signIn(context, baseURL!, user);
    await mockAvailability(page);
    // [query, the service it may preselect]: an unknown slug preselects nothing, a known one does.
    for (const [query, service] of [
      ["?service=javascript:alert(1)&date=9999-99-99", ""],
      ["?service=%3Cscript%3Ewindow.__xss=1%3C/script%3E&date=2020-01-01", ""],
      [`?service=ayurveda&date=${addDays(tomorrow(), 400)}`, "ayurveda"],
    ]) {
      await page.goto(`/book${query}`);
      const main = page.getByRole("main");
      await expect(main.getByRole("button", { name: "Book consultation" })).toBeVisible();
      await expect(main.getByLabel("Service"), query).toHaveValue(service);
      expect(
        await page.evaluate(() => (window as { __xss?: number }).__xss),
        query,
      ).toBeUndefined();
      // The member's own details are shown, read-only: there is nothing to type them into.
      await expect(main).toContainText(user.email);
      await expect(main.getByLabel("Email")).toHaveCount(0);
      await expect(main.getByLabel("Full Name")).toHaveCount(0);
    }
    expect(crashes).toEqual([]);
  });
});

test.describe("boundaries: forms under bad network conditions", () => {
  // The contact form is for registered members: stand in for a signed-in one (no real auth).
  test.beforeEach(async ({ page }) => {
    await page.route("**/api/me", (route) =>
      route.fulfill({
        json: {
          fullName: "Test Person",
          email: "test@example.com",
          avatarUrl: null,
          profileComplete: true,
          hasConsent: true,
          eligibility: "usable",
        },
      }),
    );
  });

  const booked = {
    ok: true,
    booking: {
      reference: "AB12CD34",
      serviceName: "Ayurveda",
      startsAt: `${addDays(clinicToday(), 3)}T03:30:00Z`,
      endsAt: `${addDays(clinicToday(), 3)}T04:15:00Z`,
    },
  };

  /**
   * Signs in as a member with a complete profile (only members book) and opens /book with the
   * time and the consent box taken, the availability mocked.
   */
  async function openFilledBooking(
    page: Page,
    context: BrowserContext,
    baseURL: string | undefined,
  ) {
    const user = newTestUser();
    await seedMember(user);
    await signIn(context, baseURL!, user);
    await mockAvailability(page);
    await page.goto("/book?service=ayurveda");
    // The visible <main>: while the page streams in, React keeps a hidden copy of it.
    const main = page.getByRole("main");
    await main.getByText("9:00 AM", { exact: true }).click();
    await main.getByText(/^I agree that AyurshuddhiWellness/).click();
  }

  /**
   * Clicks "Book consultation" once the bot check has passed, after an instant scroll to it: the
   * site scrolls smoothly, and a click made while the page is still moving can miss the button.
   */
  async function clickBook(page: Page, options: { clickCount?: number } = {}) {
    const button = page.getByRole("main").getByRole("button", { name: "Book consultation" });
    await expect(button).toBeEnabled();
    await button.evaluate((element) =>
      element.scrollIntoView({ behavior: "instant", block: "center" }),
    );
    await button.click(options);
  }

  test("triple-clicking Book consultation sends exactly one request", async ({
    page,
    context,
    baseURL,
  }) => {
    let requests = 0;
    await page.route("**/api/book", async (route) => {
      requests += 1;
      await new Promise((resolve) => setTimeout(resolve, 800));
      await route.fulfill({ status: 201, json: booked });
    });
    await openFilledBooking(page, context, baseURL);
    await clickBook(page, { clickCount: 3 });
    await page.keyboard.press("Enter");
    await expect(page.getByRole("main").getByRole("status")).toContainText("You're booked");
    expect(requests).toBe(1);
  });

  test("hammering Enter in the contact form sends exactly one request", async ({ page }) => {
    let requests = 0;
    await page.route("**/api/contact", async (route) => {
      requests += 1;
      await new Promise((resolve) => setTimeout(resolve, 800));
      await route.fulfill({ json: { ok: true } });
    });
    await page.goto("/contact");
    await page.getByLabel("Full Name").fill("Test Person");
    await page.getByLabel("Email").fill("test@example.com");
    await page.getByLabel("Message").fill("Hello, I would like to know more about Panchakarma.");
    // Enter only submits once the bot check has passed (the button is disabled until then).
    await expect(page.getByRole("button", { name: "Send Message" })).toBeEnabled();
    await page.getByLabel("Email").focus();
    for (let i = 0; i < 5; i += 1) await page.keyboard.press("Enter");
    await expect(page.getByRole("status")).toContainText("Your message is on its way");
    expect(requests).toBe(1);
  });

  test("a session that ends mid-booking says so and links to log in", async ({
    page,
    context,
    baseURL,
  }) => {
    await page.route("**/api/book", (route) =>
      route.fulfill({
        status: 401,
        json: { ok: false, code: "unauthorized", message: "Please log in to book a consultation." },
      }),
    );
    await openFilledBooking(page, context, baseURL);
    const submit = page.getByRole("main").getByRole("button", { name: "Book consultation" });
    await clickBook(page);
    const alert = page.locator("form [role='alert']");
    await expect(alert).toBeVisible();
    await expect(alert.getByRole("link", { name: "Log in" })).toHaveAttribute(
      "href",
      /^\/login\?next=%2Fbook/,
    );
    // Nothing is stuck: the form can be submitted again.
    await expect(submit).toBeEnabled();
  });

  test("a profile that lost its phone is sent to finish it, not told to retry", async ({
    page,
    context,
    baseURL,
  }) => {
    await page.route("**/api/book", (route) =>
      route.fulfill({
        status: 403,
        json: {
          ok: false,
          code: "profile_incomplete",
          message: "Please add your name and phone number to your profile first.",
        },
      }),
    );
    await openFilledBooking(page, context, baseURL);
    await clickBook(page);
    const alert = page.locator("form [role='alert']");
    await expect(alert).toContainText("Please add your name and phone number");
    await expect(alert.getByRole("link", { name: "Complete your profile" })).toHaveAttribute(
      "href",
      /^\/signup\?complete=1&next=%2Fbook/,
    );
  });

  const failures: [string, Parameters<import("@playwright/test").Route["fulfill"]>[0] | "abort"][] =
    [
      ["the connection drops", "abort"],
      [
        "a proxy returns an HTML error page",
        { status: 502, contentType: "text/html", body: "<h1>502 Bad Gateway</h1>" },
      ],
      ["the API fails without a message", { status: 500, json: { ok: false } }],
      ["the API returns an empty body", { status: 200, body: "" }],
    ];

  for (const [label, failure] of failures) {
    test(`booking shows an error and can retry when ${label}`, async ({
      page,
      context,
      baseURL,
    }) => {
      const errors = watchErrors(page);
      let attempt = 0;
      await page.route("**/api/book", async (route) => {
        attempt += 1;
        if (attempt > 1) return route.fulfill({ status: 201, json: booked });
        if (failure === "abort") return route.abort("connectionreset");
        return route.fulfill(failure);
      });
      await openFilledBooking(page, context, baseURL);
      const submit = page.getByRole("main").getByRole("button", { name: "Book consultation" });
      await clickBook(page);

      const alert = page.locator("form [role='alert']");
      await expect(alert).toBeVisible();
      expect((await alert.innerText()).trim().length).toBeGreaterThan(10);
      await expect(submit).toBeEnabled();

      await clickBook(page);
      await expect(page.getByRole("main").getByRole("status")).toContainText("You're booked");
      expect(errors.filter((e) => !e.includes("Failed to load resource"))).toEqual([]);
    });
  }

  test("a request that never answers times out instead of spinning forever", async ({
    page,
    context,
    baseURL,
  }) => {
    await page.clock.install();
    await page.route("**/api/book", () => {
      // Never fulfilled.
    });
    await openFilledBooking(page, context, baseURL);
    const submit = page.getByRole("main").getByRole("button", { name: "Book consultation" });
    await clickBook(page);
    await expect(page.getByRole("main").getByRole("button", { name: "Booking…" })).toBeDisabled();
    await page.clock.runFor(30_000);
    await expect(page.locator("form [role='alert']")).toBeVisible();
    await expect(submit).toBeEnabled();
  });
});
