import { expect, test, type Page } from "./support/browser";
import { SERVICES } from "@ayurshuddhi/shared/services";
import { TEST_BLOG_URL, TEST_SITE_URL } from "./support/site";

// Head tags, structured data, sitemap and robots. The build runs with NEXT_PUBLIC_SITE_URL set to
// TEST_SITE_URL (playwright.config.ts) while pages are served from localhost, so any localhost
// URL in the output is a real leak. Viewport-independent: runs once.

test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "viewport-independent");
});

const BRAND = "AyurshuddhiWellness";

/** Every indexable page, with the JSON-LD types it should carry. */
const INDEXABLE: { path: string; types: string[] }[] = [
  { path: "/", types: ["MedicalClinic"] },
  { path: "/about", types: ["Physician", "BreadcrumbList"] },
  { path: "/services", types: ["BreadcrumbList"] },
  { path: "/contact", types: ["MedicalClinic", "BreadcrumbList"] },
  { path: "/privacy-policy", types: ["BreadcrumbList"] },
  { path: "/terms", types: ["BreadcrumbList"] },
  ...SERVICES.map((service) => ({
    path: `/${service.slug}`,
    types: ["Service", "BreadcrumbList"],
  })),
];

const NOINDEX = [
  "/login",
  "/signup",
  "/profile",
  "/forgot-password",
  "/reset-password",
  "/maintenance",
  "/blogs/dinacharya-daily-routine",
];

type JsonLd = Record<string, unknown> & { "@type": string };

/**
 * React streams each finished Suspense boundary into a hidden `<div id="S:n">` and swaps it in a
 * moment later; until then the page's content is briefly in the DOM twice.
 */
async function streamed(page: Page) {
  await expect(page.locator('div[hidden][id^="S:"]')).toHaveCount(0);
}

async function jsonLd(page: Page): Promise<JsonLd[]> {
  await streamed(page);
  const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
  return blocks.map((text) => JSON.parse(text) as JsonLd);
}

async function head(page: Page) {
  const attr = (selector: string, name: string) =>
    page.locator(selector).first().getAttribute(name);
  return {
    canonical: await attr('link[rel="canonical"]', "href"),
    ogUrl: await attr('meta[property="og:url"]', "content"),
    ogTitle: await attr('meta[property="og:title"]', "content"),
    ogImage: await attr('meta[property="og:image"]', "content"),
    twitterImage: await attr('meta[name="twitter:image"]', "content"),
    description: await attr('meta[name="description"]', "content"),
  };
}

for (const { path, types } of INDEXABLE) {
  test(`${path}: absolute production URLs, no localhost, expected JSON-LD`, async ({ page }) => {
    await page.goto(path);
    const tags = await head(page);
    const expected = path === "/" ? TEST_SITE_URL : `${TEST_SITE_URL}${path}`;
    expect(tags.canonical?.replace(/\/$/, "")).toBe(expected);
    expect(tags.ogUrl?.replace(/\/$/, "")).toBe(expected);
    expect(tags.ogImage).toMatch(new RegExp(`^${TEST_SITE_URL}/`));
    expect(tags.twitterImage).toMatch(new RegExp(`^${TEST_SITE_URL}/`));

    const data = await jsonLd(page);
    expect(data.map((block) => block["@type"]).sort()).toEqual([...types].sort());
    for (const block of data) {
      expect(block["@context"]).toBe("https://schema.org");
      expect(JSON.stringify(block)).not.toContain("localhost");
    }

    const headHtml = await page.locator("head").innerHTML();
    expect(headHtml).not.toContain("localhost");
  });
}

test("the clinic JSON-LD is built from content/site.ts", async ({ page }) => {
  await page.goto("/contact");
  const clinic = (await jsonLd(page)).find((block) => block["@type"] === "MedicalClinic");
  expect(clinic).toMatchObject({
    "@id": `${TEST_SITE_URL}/#clinic`,
    name: BRAND,
    url: TEST_SITE_URL,
    telephone: "+91 8510049114",
    email: "ayurshuddhiwellness@gmail.com",
    address: {
      "@type": "PostalAddress",
      streetAddress: "A-228 Sector 36",
      addressLocality: "Greater Noida",
      postalCode: "201310",
      addressCountry: "IN",
    },
    openingHoursSpecification: [
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
        opens: "09:00",
        closes: "19:00",
      },
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: ["Sunday"],
        opens: "10:00",
        closes: "14:00",
      },
    ],
  });
  // The same hours, as shown on the page.
  await expect(page.getByRole("main").getByText("9:00 AM – 7:00 PM")).toBeVisible();
});

test("a service page: title format, its own description, Service and breadcrumbs", async ({
  page,
}) => {
  await page.goto("/panchakarma");
  await expect(page).toHaveTitle(`Panchakarma in Greater Noida | ${BRAND}`);
  const tags = await head(page);
  expect(tags.ogTitle).toBe(`Panchakarma in Greater Noida | ${BRAND}`);
  const data = await jsonLd(page);
  expect(data.find((block) => block["@type"] === "Service")).toMatchObject({
    name: "Panchakarma",
    description: tags.description,
    url: `${TEST_SITE_URL}/panchakarma`,
    provider: { "@id": `${TEST_SITE_URL}/#clinic` },
  });
  expect(data.find((block) => block["@type"] === "BreadcrumbList")).toMatchObject({
    itemListElement: [
      { position: 1, name: "Home", item: TEST_SITE_URL },
      { position: 2, name: "Services", item: `${TEST_SITE_URL}/services` },
      { position: 3, name: "Panchakarma", item: `${TEST_SITE_URL}/panchakarma` },
    ],
  });
});

test("every indexable page has its own title and description", async ({ page }) => {
  const seen = { titles: new Set<string>(), descriptions: new Set<string>() };
  for (const { path } of INDEXABLE) {
    await page.goto(path);
    const title = await page.title();
    const { description, ogTitle } = await head(page);
    expect(seen.titles.has(title), `${path} repeats the title "${title}"`).toBe(false);
    expect(description, `${path} has no description`).toBeTruthy();
    expect(seen.descriptions.has(description!), `${path} repeats its description`).toBe(false);
    expect(ogTitle, `${path} shares another page's title`).toBe(title);
    seen.titles.add(title);
    seen.descriptions.add(description!);
  }
});

test("/about has exactly one visible h1", async ({ page }) => {
  await page.goto("/about");
  await expect(page.locator("h1:visible")).toHaveCount(1);
});

for (const path of NOINDEX) {
  test(`${path} is noindex`, async ({ page }) => {
    // /profile sends signed-out visitors to /login, which is noindex too.
    await page.goto(path);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  });
}

test("the sitemap lists only the indexable pages, on the production domain", async ({
  request,
}) => {
  const xml = await (await request.get("/sitemap.xml")).text();
  const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
  const expected = INDEXABLE.map(({ path }) =>
    path === "/" ? TEST_SITE_URL : `${TEST_SITE_URL}${path}`,
  );
  expect(urls.sort()).toEqual(expected.sort());
});

test("robots.txt allows everything and points to the sitemap", async ({ request }) => {
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("Allow: /");
  expect(robots).not.toContain("Disallow");
  expect(robots).toContain(`Sitemap: ${TEST_SITE_URL}/sitemap.xml`);
});

test("the old blog index permanently redirects to the journal", async ({ request }) => {
  const response = await request.get("/blogs", { maxRedirects: 0 });
  expect(response.status()).toBe(308);
  expect(response.headers().location).toBe(TEST_BLOG_URL);
});

test("a *.vercel.app host 308s to the production domain with the same path and query", async ({
  request,
}) => {
  const moved = await request.get("/ayurveda?ref=x&y=1", {
    headers: { host: "ayurshuddhi-website-main.vercel.app" },
    maxRedirects: 0,
  });
  expect(moved.status()).toBe(308);
  expect(moved.headers().location).toBe(`${TEST_SITE_URL}/ayurveda?ref=x&y=1`);

  const own = await request.get("/ayurveda", { maxRedirects: 0 });
  expect(own.status()).toBe(200);
});
