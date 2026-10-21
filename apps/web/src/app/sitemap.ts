import type { MetadataRoute } from "next";
import { site } from "@/frontend/content/site";
import { SERVICE_SLUGS } from "@ayurshuddhi/shared/services";

/**
 * The indexable pages only: home, the marketing pages, every service page and the legal pages,
 * as absolute URLs on the production domain. Account pages are noindex and stay out. So does the
 * blog until it launches (the menu and footer still send "Blogs" to /maintenance).
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const page = (
    path: string,
    priority: number,
    changeFrequency: "weekly" | "monthly" | "yearly",
  ) => ({ url: `${site.url}${path}`, lastModified: now, changeFrequency, priority });

  return [
    page("", 1, "monthly"),
    ...SERVICE_SLUGS.map((slug) => page(`/${slug}`, 0.9, "monthly")),
    page("/services", 0.8, "monthly"),
    page("/about", 0.7, "yearly"),
    page("/contact", 0.7, "yearly"),
    page("/privacy-policy", 0.2, "yearly"),
    page("/terms", 0.2, "yearly"),
  ];
}
