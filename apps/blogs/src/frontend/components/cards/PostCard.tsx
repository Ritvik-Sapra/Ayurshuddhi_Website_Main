import Link from "next/link";
import { blogCopy } from "@/frontend/content/blog";
import { SanityImage } from "@/frontend/components/ui/SanityImage";
import { formatDate } from "@/frontend/lib/format";
import type { PostSummary } from "@/shared/post";

export function PostCard({ post, priority }: { post: PostSummary; priority?: boolean }) {
  return (
    <article className="post-card group flex flex-col overflow-hidden rounded-card bg-cream">
      <Link href={`/${post.slug}`} className="block aspect-3/2 overflow-hidden">
        <SanityImage
          image={post.coverImage}
          sizes="(min-width: 1024px) 384px, (min-width: 768px) 50vw, 100vw"
          priority={priority}
          className="size-full object-cover"
        />
      </Link>
      <div className="flex flex-1 flex-col gap-3 p-6">
        <p className="text-eyebrow font-semibold uppercase tracking-(--tracking-label) text-green">
          {post.category ? `${post.category} · ` : ""}
          <time dateTime={post.publishedAt}>{formatDate(post.publishedAt)}</time>
        </p>
        <h2 className="text-h6 text-green-dark">
          <Link href={`/${post.slug}`} className="hover:underline">
            {post.title}
          </Link>
        </h2>
        <p className="text-body text-ink">{post.excerpt}</p>
        <Link
          href={`/${post.slug}`}
          aria-label={`${blogCopy.home.readMore}: ${post.title}`}
          className="mt-auto inline-flex min-h-11 items-center text-body font-semibold text-green hover:text-green-dark"
        >
          {blogCopy.home.readMore} &rarr;
        </Link>
      </div>
    </article>
  );
}
