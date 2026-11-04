import Link from "next/link";
import { blogCopy } from "@/frontend/content/blog";
import { PostMeta } from "@/frontend/components/cards/PostCard";
import { SanityImage } from "@/frontend/components/ui/SanityImage";
import type { PostSummary } from "@/shared/post";

/** The newest post: image beside the text from 768px, stacked full width below. */
export function FeaturedPostCard({ post }: { post: PostSummary }) {
  return (
    <article className="post-card grid overflow-hidden rounded-card bg-cream md:grid-cols-2">
      <Link
        href={`/${post.slug}`}
        aria-hidden="true"
        tabIndex={-1}
        className="block aspect-3/2 overflow-hidden md:aspect-auto md:min-h-80"
      >
        <SanityImage
          image={post.coverImage}
          sizes="(min-width: 1280px) 576px, (min-width: 768px) 50vw, 100vw"
          priority
          className="size-full object-cover"
        />
      </Link>
      <div className="flex flex-col justify-center gap-4 p-6 md:p-10">
        <p className="text-small font-semibold uppercase tracking-(--tracking-label) text-green-dark">
          {blogCopy.home.featured}
        </p>
        <PostMeta post={post} />
        <h2 className="text-h5 text-green-dark md:text-h4">
          <Link href={`/${post.slug}`} className="hover:underline">
            {post.title}
          </Link>
        </h2>
        <p className="text-body-l text-ink">{post.excerpt}</p>
        <Link
          href={`/${post.slug}`}
          aria-label={`${blogCopy.home.readMore}: ${post.title}`}
          className="inline-flex min-h-11 items-center text-body font-semibold text-green hover:text-green-dark"
        >
          {blogCopy.home.readMore} &rarr;
        </Link>
      </div>
    </article>
  );
}
