import { getPosts } from "@/backend/sanity/posts";
import { PostList } from "@/frontend/components/sections/PostList";

/** Safety net: the webhook refreshes this on every change, this covers a missed delivery. */
export const revalidate = 86400;

export default async function HomePage() {
  return <PostList posts={await getPosts()} />;
}
