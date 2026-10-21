import type { MetadataRoute } from "next";
import { site } from "@/frontend/content/site";

/**
 * Everything may be crawled. Private pages carry `noindex` instead of a Disallow: a disallowed
 * page can't be crawled, so its noindex would never be seen.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: `${site.url}/sitemap.xml`,
  };
}
