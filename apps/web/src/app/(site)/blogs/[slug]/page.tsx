import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getBlogPost } from "@/frontend/content";
import { blogPosts } from "@/frontend/content/blogs";
import { site } from "@/frontend/content/site";
import { breadcrumbJsonLd } from "@/frontend/lib/jsonld";
import { pageMetadata } from "@/frontend/lib/metadata";
import { JsonLd } from "@/frontend/components/ui/JsonLd";
import { ArticleView } from "@/frontend/components/sections/blog/ArticleView";

// Only published posts have a page; every other slug is a 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return blogPosts.filter((post) => post.published).map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({ params }: PageProps<"/blogs/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const post = await getBlogPost(slug);
  if (!post) return {};
  return {
    ...pageMetadata({
      title: post.title,
      description: post.excerpt,
      path: `/blogs/${post.slug}`,
      article: { publishedTime: post.date?.iso, modifiedTime: post.updated?.iso },
    }),
    // Keep old article links working while the journal owns indexable blog content.
    robots: { index: false, follow: true },
  };
}

/** Figma: Article (Dinacharya). */
export default async function BlogArticlePage({ params }: PageProps<"/blogs/[slug]">) {
  const { slug } = await params;
  const post = await getBlogPost(slug);
  if (!post) notFound();

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: post.excerpt,
    datePublished: post.date?.iso,
    dateModified: post.updated?.iso,
    author: { "@type": "Organization", name: site.name },
    publisher: { "@type": "Organization", name: site.name },
  };

  return (
    <>
      <ArticleView post={post} />
      <JsonLd data={jsonLd} />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Blogs", path: "/blogs" },
          { name: post.title, path: `/blogs/${post.slug}` },
        ])}
      />
    </>
  );
}
