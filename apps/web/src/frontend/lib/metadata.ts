import type { Metadata } from "next";
import { site } from "@/frontend/content/site";

type PageMetadata = {
  /** The page's name; the root layout's template adds " | AyurshuddhiWellness". */
  title: string | { absolute: string };
  description: string;
  /** Path from the site root ("/about"): the canonical URL and og:url (made absolute by metadataBase). */
  path: string;
  /** Blog posts: shared as an article with its dates. */
  article?: { publishedTime?: string; modifiedTime?: string };
};

/** The default share image, rendered by app/opengraph-image.tsx. */
export const shareImage = {
  url: "/opengraph-image",
  width: 1200,
  height: 630,
  alt: `${site.name}: Ayurveda & Naturopathy in Greater Noida`,
};

/**
 * Title, description, canonical and share tags for one indexable page. A page's `openGraph`
 * replaces the layout's whole object, image included, so the shared fields are repeated here
 * (before this, every page that only set a title was shared with the home page's title). Twitter
 * copies Open Graph.
 */
export function pageMetadata({ title, description, path, article }: PageMetadata): Metadata {
  const shareTitle = typeof title === "string" ? `${title} | ${site.name}` : title.absolute;
  const shared = {
    siteName: site.name,
    locale: "en_IN",
    url: path,
    title: shareTitle,
    description,
    images: [shareImage],
  };
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: article
      ? { ...shared, type: "article", ...article }
      : { ...shared, type: "website" },
  };
}
