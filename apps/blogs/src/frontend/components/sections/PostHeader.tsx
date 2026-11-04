import { blogCopy } from "@/frontend/content/blog";
import { SanityImage } from "@/frontend/components/ui/SanityImage";
import { formatDate } from "@/frontend/lib/format";
import type { Post } from "@/shared/post";

export function PostHeader({ post }: { post: Post }) {
  const { post: copy } = blogCopy;
  const showUpdated = post.updatedAt.slice(0, 10) !== post.publishedAt.slice(0, 10);
  return (
    <header>
      {post.categories.length > 0 && (
        <p className="text-eyebrow font-semibold uppercase tracking-(--tracking-label)">
          {post.categories.map((category) => category.title).join(" · ")}
        </p>
      )}
      <h1 className="mt-3 text-h4 text-green-dark md:text-h2">{post.title}</h1>
      <p className="mt-4 text-body-l text-ink">{post.excerpt}</p>
      <dl className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-small text-green">
        <div className="flex gap-1">
          <dt>{copy.by}</dt>
          <dd className="font-semibold">{post.author.name}</dd>
        </div>
        <div className="flex gap-1">
          <dt>{copy.publishedOn}</dt>
          <dd>
            <time dateTime={post.publishedAt}>{formatDate(post.publishedAt)}</time>
          </dd>
        </div>
        {showUpdated && (
          <div className="flex gap-1">
            <dt>{copy.updatedOn}</dt>
            <dd>
              <time dateTime={post.updatedAt}>{formatDate(post.updatedAt)}</time>
            </dd>
          </div>
        )}
        {post.reviewedBy && (
          <div className="flex gap-1">
            <dt>{copy.reviewedBy}</dt>
            <dd className="font-semibold">{post.reviewedBy}</dd>
          </div>
        )}
      </dl>
      <SanityImage
        image={post.coverImage}
        sizes="(min-width: 1024px) 896px, 100vw"
        priority
        className="mt-8 h-auto w-full rounded-card"
      />
    </header>
  );
}
