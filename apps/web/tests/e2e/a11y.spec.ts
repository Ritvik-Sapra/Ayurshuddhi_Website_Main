import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "./support/browser";

// Measure the settled colour palette without the page entrance fades.
test.use({ reducedMotion: "reduce" });

const pages = [
  "/",
  "/ayurveda",
  "/panchakarma",
  "/services",
  "/about",
  "/blogs",
  "/blogs/dinacharya-daily-routine",
  "/contact",
  "/privacy-policy",
  "/terms",
];

/**
 * Waits for every entrance (page fade, reveals, home intro) to finish, so axe never measures text
 * contrast halfway through a fade. Endless loops and scroll-driven animations never finish and
 * don't change contrast, so they don't count.
 */
function settled(page: Page) {
  return page.waitForFunction(() =>
    document
      .getAnimations()
      .every(
        (animation) =>
          animation.playState !== "running" ||
          animation.timeline !== document.timeline ||
          animation.effect?.getComputedTiming().endTime === Infinity,
      ),
  );
}

for (const path of pages) {
  test(`no WCAG A/AA violations on ${path}`, async ({ page }) => {
    await page.goto(path);
    await settled(page);
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
  });
}
