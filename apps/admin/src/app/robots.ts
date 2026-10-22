import type { MetadataRoute } from "next";

/** The admin panel is private: no crawler may read any of it. There is deliberately no sitemap. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", disallow: "/" } };
}
