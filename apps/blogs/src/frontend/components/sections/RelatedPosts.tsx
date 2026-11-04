import { PostCard } from "@/frontend/components/cards/PostCard";
import { blogCopy } from "@/frontend/content/blog";
import type { PostSummary } from "@/shared/post";

export function RelatedPosts({ posts }: { posts: PostSummary[] }) {
  if (posts.length === 0) return null;
  return (
    <section aria-labelledby="related-heading">
      <h2 id="related-heading" className="text-h5 text-green-dark">
        {blogCopy.post.related}
      </h2>
      <div className="mt-6 grid gap-6 md:grid-cols-3">
        {posts.map((post) => (
          <PostCard key={post._id} post={post} />
        ))}
      </div>
    </section>
  );
}
