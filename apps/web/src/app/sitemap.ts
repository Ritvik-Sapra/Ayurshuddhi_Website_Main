import type { MetadataRoute } from "next";
import { privacyPolicy, termsOfService } from "@/frontend/content/legal";
import { site } from "@/frontend/content/site";
import { SERVICE_SLUGS } from "@ayurshuddhi/shared/services";

/** Canonical pages on the clinic site. The journal publishes its own sitemap on its subdomain. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: site.url },
    ...SERVICE_SLUGS.map((slug) => ({ url: `${site.url}/${slug}` })),
    { url: `${site.url}/services` },
    { url: `${site.url}/about` },
    { url: `${site.url}/contact` },
    { url: `${site.url}/privacy-policy`, lastModified: privacyPolicy.lastUpdated.iso },
    { url: `${site.url}/terms`, lastModified: termsOfService.lastUpdated.iso },
  ];
}
