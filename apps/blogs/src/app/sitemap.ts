import type { MetadataRoute } from "next";
import { getPostSlugs } from "@/backend/sanity/posts";
import { site } from "@/frontend/content/site";

export const revalidate = 86400;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const posts = await getPostSlugs();
  return [
    { url: site.url, lastModified: posts[0]?.updatedAt },
    ...posts.map(({ slug, updatedAt }) => ({
      url: `${site.url}/${slug}`,
      lastModified: updatedAt,
    })),
  ];
}
