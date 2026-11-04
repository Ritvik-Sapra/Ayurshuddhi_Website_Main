import { blogCopy } from "@/frontend/content/blog";
import { FeaturedPostCard } from "@/frontend/components/cards/FeaturedPostCard";
import { PostCard } from "@/frontend/components/cards/PostCard";
import type { PostSummary } from "@/shared/post";

export function PostList({ posts }: { posts: PostSummary[] }) {
  const { home } = blogCopy;
  const [featured, ...rest] = posts;
  return (
    <section className="py-14 lg:py-20">
      <div className="mx-auto w-full max-w-6xl px-(--gutter)">
        <header className="max-w-3xl">
          <p className="text-eyebrow font-semibold uppercase tracking-(--tracking-label)">
            {home.eyebrow}
          </p>
          <h1 className="mt-3 text-h4 text-green-dark md:text-h2">{home.title}</h1>
          <p className="mt-4 text-body-l text-ink">{home.intro}</p>
        </header>
        {!featured ? (
          <p className="mt-12 text-body-l text-ink">{home.empty}</p>
        ) : (
          <>
            <div className="mt-12">
              <FeaturedPostCard post={featured} />
            </div>
            {rest.length > 0 && (
              <div className="mt-8 grid gap-8 md:grid-cols-2 lg:grid-cols-3">
                {rest.map((post, index) => (
                  <PostCard key={post._id} post={post} priority={index < 2} />
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
