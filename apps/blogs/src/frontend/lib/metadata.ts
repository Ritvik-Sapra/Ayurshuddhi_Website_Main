import type { Metadata } from "next";
import { site } from "@/frontend/content/site";
import type { Post } from "@/shared/post";
import { sanityImageUrl } from "./sanityImage";
import { mainSitePath } from "./urls";

/** Share image: the SEO image if set, else the cover, cropped to the 1200x630 card ratio. */
export function shareImageUrl(post: Post): string {
  const src = post.seo.ogImage ?? post.coverImage?.src;
  if (!src) return mainSitePath("/opengraph-image");
  return sanityImageUrl(src, {
    width: 1200,
    height: 630,
  });
}

/** SEO fields with fallbacks to title, excerpt and cover image. */
export function postMetadata(post: Post): Metadata {
  const title = post.seo.metaTitle ?? post.title;
  const description = post.seo.metaDescription ?? post.excerpt;
  const image = {
    url: shareImageUrl(post),
    width: 1200,
    height: 630,
    alt: post.coverImage?.alt ?? post.title,
  };
  return {
    title,
    description,
    alternates: { canonical: `/${post.slug}` },
    openGraph: {
      type: "article",
      siteName: site.name,
      locale: site.locale,
      url: `/${post.slug}`,
      title,
      description,
      images: [image],
      publishedTime: post.publishedAt,
      modifiedTime: post.updatedAt,
      authors: [post.author.name],
    },
    twitter: { card: "summary_large_image", title, description, images: [image.url] },
  };
}
