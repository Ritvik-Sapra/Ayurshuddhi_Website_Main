import { blogCopy } from "@/frontend/content/blog";
import { SanityImage } from "@/frontend/components/ui/SanityImage";
import type { PostAuthor } from "@/shared/post";

/** The medical disclaimer (text in content/blog.ts) and the author card. */
export function PostFooter({ author }: { author: PostAuthor }) {
  const { post } = blogCopy;
  return (
    <div className="flex flex-col gap-8">
      <aside className="rounded-card bg-cream p-6">
        <h2 className="text-h6 text-green-dark">{post.disclaimerTitle}</h2>
        <p className="mt-2 text-small text-ink">{post.disclaimer}</p>
      </aside>
      <section aria-label={post.aboutAuthor} className="flex items-start gap-4">
        {author.image && (
          <SanityImage
            image={author.image}
            alt={author.name}
            sizes="80px"
            className="size-20 shrink-0 rounded-full object-cover"
          />
        )}
        <div>
          <p className="text-small font-semibold uppercase tracking-(--tracking-label)">
            {post.aboutAuthor}
          </p>
          <p className="mt-1 font-heading text-h6 text-green-dark">{author.name}</p>
          {author.role && <p className="text-small text-green">{author.role}</p>}
          {author.bio && <p className="mt-2 text-body text-ink">{author.bio}</p>}
        </div>
      </section>
    </div>
  );
}
