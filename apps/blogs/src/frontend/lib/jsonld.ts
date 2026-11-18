import type { BlogPosting, WithContext } from "schema-dts";
import { site } from "@/frontend/content/site";
import type { Post } from "@/shared/post";
import { mainSitePath } from "./urls";

/** Article structured data for one post. `image` is the absolute share-image URL. */
export function articleJsonLd(post: Post, image: string): WithContext<BlogPosting> {
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.seo.metaDescription ?? post.excerpt,
    image,
    datePublished: post.publishedAt,
    dateModified: post.updatedAt,
    mainEntityOfPage: `${site.url}/${post.slug}`,
    author: {
      "@type": post.author.isOrganization ? "Organization" : "Person",
      name: post.author.name,
    },
    publisher: {
      "@type": "Organization",
      name: site.mainSiteName,
      url: site.mainUrl,
      logo: mainSitePath("/brand/ayurshuddhi-logo-full.svg"),
    },
  };
}

/** Serialises JSON-LD safely for inlining in a <script> tag. */
export function jsonLdString(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
