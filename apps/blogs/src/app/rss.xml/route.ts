import { getPosts } from "@/backend/sanity/posts";
import { blogCopy } from "@/frontend/content/blog";
import { site } from "@/frontend/content/site";

export const dynamic = "force-static";
export const revalidate = 86400;

const escape = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export async function GET() {
  const posts = await getPosts();
  const items = posts
    .map((post) => {
      const url = `${site.url}/${post.slug}`;
      return `<item>
<title>${escape(post.title)}</title>
<link>${url}</link>
<guid isPermaLink="true">${url}</guid>
<pubDate>${new Date(post.publishedAt).toUTCString()}</pubDate>
<description>${escape(post.excerpt)}</description>${post.category ? `\n<category>${escape(post.category)}</category>` : ""}
</item>`;
    })
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>${escape(blogCopy.rss.title)}</title>
<link>${site.url}</link>
<description>${escape(site.description)}</description>
<language>en-IN</language>
<atom:link href="${site.url}/rss.xml" rel="self" type="application/rss+xml" />
${items}
</channel>
</rss>`;

  return new Response(xml, {
    headers: { "Content-Type": "application/rss+xml; charset=utf-8" },
  });
}
