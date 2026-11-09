import { expect, test, type Page } from "./support/browser";
import { seedMember } from "./support/db";
import { newTestUser, signIn } from "./support/session";

/** Phone checks. Every test sets its own viewport, so they run in the "mobile" project only. */
test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== "mobile", "sets its own phone viewports");
});

const ROUTES = [
  "/",
  "/about",
  "/services",
  "/ayurveda",
  "/contact",
  // Signed out, /book shows the member gate instead of the form.
  "/book",
  "/login",
  "/signup",
  "/privacy-policy",
  "/terms",
];

/** The booking form is for members: these open it signed in, the second with a service chosen so the strip of day chips is on the page. */
const MEMBER_ROUTES = ["/book", "/book?service=ayurveda"];

const PHONES = [
  { width: 320, height: 568 },
  { width: 375, height: 667 },
  { width: 390, height: 844 },
  { width: 412, height: 915 },
];

/** Controls iOS zooms into when focused below 16px (not checkboxes, radios or buttons). */
const TYPED_CONTROLS =
  "input:not([type=checkbox], [type=radio], [type=hidden], [type=submit], [type=button], [type=reset]), select, textarea";

/**
 * Everything that sticks out past the left or right edge of the screen. body has
 * `overflow-x: clip`, which hides real overflow from scrollWidth, so this also looks for any box
 * past the edge that no sideways-scrolling or clipping container of its own holds in. Only
 * containing blocks count: an absolutely positioned box escapes the overflow of every static
 * ancestor between it and its containing block.
 */
function sidewaysOverflow(page: Page) {
  return page.evaluate(() => {
    const root = document.documentElement;
    const width = root.clientWidth;
    const found: string[] = [];
    if (root.scrollWidth > width) found.push(`html scrollWidth ${root.scrollWidth} > ${width}`);
    for (const element of document.body.querySelectorAll("*")) {
      const box = element.getBoundingClientRect();
      if (!box.width || !box.height) continue;
      if (box.left >= -1 && box.right <= width + 1) continue;
      let held = false;
      let position = getComputedStyle(element).position;
      for (
        let parent = element.parentElement;
        parent && parent !== document.body && !held && position !== "fixed";
        parent = parent.parentElement
      ) {
        const style = getComputedStyle(parent);
        const containing = style.position !== "static" || style.transform !== "none";
        if (position === "absolute" && !containing) continue;
        held = style.overflowX !== "visible";
        position = style.position;
      }
      if (held) continue;
      const name = `${element.tagName.toLowerCase()}.${String(element.className).slice(0, 60)}`;
      found.push(`${name} spans ${Math.round(box.left)}..${Math.round(box.right)} of ${width}`);
    }
    return found;
  });
}

async function checkRoute(page: Page, route: string) {
  await page.goto(route);
  // Let entrances, fonts and late content (availability on /book) settle.
  await page.waitForLoadState("load");
  await page.waitForTimeout(800);

  expect(await sidewaysOverflow(page)).toEqual([]);

  const small = await page.locator(TYPED_CONTROLS).evaluateAll((controls) =>
    controls
      .filter((control) => control.getClientRects().length > 0)
      .map((control) => ({
        id: control.id || control.getAttribute("name") || control.tagName,
        size: parseFloat(getComputedStyle(control).fontSize),
      }))
      .filter((control) => control.size < 16),
  );
  expect(small).toEqual([]);
}

for (const phone of PHONES) {
  test.describe(`${phone.width}x${phone.height}`, () => {
    test.use({ viewport: phone, isMobile: true, hasTouch: true });

    for (const route of ROUTES) {
      test(`${route}: nothing sideways, form fields at 16px+`, async ({ page }) => {
        await checkRoute(page, route);
      });
    }

    for (const route of MEMBER_ROUTES) {
      test(`${route} as a member: nothing sideways, form fields at 16px+`, async ({
        page,
        context,
        baseURL,
      }) => {
        const user = newTestUser();
        await seedMember(user);
        await signIn(context, baseURL!, user);
        await checkRoute(page, route);
      });
    }
  });
}

/** Opens the menu and waits for its links to finish dropping in. */
async function openMenu(page: Page) {
  await page.getByRole("button", { name: "Open menu" }).click();
  const menu = page.getByRole("dialog", { name: "Site menu" });
  await expect(menu).toBeVisible();
  // The booking block is the last to drop in.
  await expect(menu.locator(".rm-link").last()).toHaveCSS("opacity", "1");
  return menu;
}

for (const phone of [
  { width: 375, height: 667 },
  { width: 390, height: 650 },
]) {
  test.describe(`menu at ${phone.width}x${phone.height}`, () => {
    test.use({ viewport: phone, isMobile: true, hasTouch: true });

    test("every link, Log in and Create account included, shows without scrolling", async ({
      page,
    }) => {
      await page.goto("/about");
      const menu = await openMenu(page);
      for (const link of await menu
        .getByRole("navigation", { name: "Menu" })
        .getByRole("link")
        .all()) {
        // ratio 1: not cut off by the screen edge or by any scroll container.
        await expect(link).toBeInViewport({ ratio: 1 });
      }
      await expect(menu.locator('a[href="/login"]')).toBeInViewport({ ratio: 1 });
      await expect(menu.locator('a[href="/signup"]')).toBeInViewport({ ratio: 1 });
    });
  });
}

test.describe("home at 375x667", () => {
  test.use({ viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true });

  test("Book Now is on the first screen", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("link", { name: "Book Now" })).toBeInViewport({ ratio: 1 });
  });
});

test.describe("landscape 667x375", () => {
  test.use({ viewport: { width: 667, height: 375 }, isMobile: true, hasTouch: true });

  test("home: the headline and Book Now are on the first screen", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole("link", { name: "Book Now" })).toBeInViewport({ ratio: 1 });
  });

  test("menu: links never overlap, and Log in and Create account show", async ({ page }) => {
    await page.goto("/about");
    const menu = await openMenu(page);
    const boxes = [];
    for (const link of await menu
      .getByRole("navigation", { name: "Menu" })
      .getByRole("link")
      .all()) {
      const box = await link.boundingBox();
      expect(box).not.toBeNull();
      if (box) boxes.push({ name: await link.innerText(), ...box });
    }
    // The rows sit edge to edge with a divider, so they must not overlap (no clear gap needed).
    const gap = 0;
    for (const [index, a] of boxes.entries()) {
      for (const b of boxes.slice(index + 1)) {
        const apart =
          a.x + a.width + gap <= b.x ||
          b.x + b.width + gap <= a.x ||
          a.y + a.height + gap <= b.y ||
          b.y + b.height + gap <= a.y;
        expect(apart, `"${a.name}" overlaps "${b.name}"`).toBe(true);
      }
    }
    await expect(menu.locator('a[href="/login"]')).toBeInViewport({ ratio: 1 });
    await expect(menu.locator('a[href="/signup"]')).toBeInViewport({ ratio: 1 });
  });
});

test.describe("touch screens", () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test("the nav chips have their background without hover", async ({ page }) => {
    // /contact is green behind the chips, where a bare chip used to disappear.
    await page.goto("/contact");
    for (const chip of [
      page.getByRole("button", { name: "Open menu" }),
      page.getByRole("banner").getByRole("link", { name: /home$/i }),
    ]) {
      const background = await chip.evaluate(
        (element) => getComputedStyle(element).backgroundColor,
      );
      expect(background).not.toBe("rgba(0, 0, 0, 0)");
      expect(background).not.toBe("transparent");
    }
  });

  test("/about has exactly one visible h1", async ({ page }) => {
    await page.goto("/about");
    await expect(page.locator("h1:visible")).toHaveCount(1);
    await expect(page.locator("h1:visible")).toBeInViewport();
  });

  test("the 404 page has a real link home", async ({ page }) => {
    await page.goto("/this-route-does-not-exist");
    const home = page.getByRole("link", { name: "Back to Home" });
    await expect(home).toBeVisible();
    await expect(home).toHaveAttribute("href", "/");
    expect((await home.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  });
});
