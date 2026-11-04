import "server-only";
import { cache } from "react";
import type { Post, PostSummary } from "@/shared/post";
import { client } from "./client";
import { POST_QUERY, POST_SLUGS_QUERY, POSTS_QUERY, RELATED_POSTS_QUERY } from "./queries";

/** Cache tags (see api/revalidate): "post" on every fetch, plus "post:<slug>" on a post page. */
export const postTag = (slug: string) => `post:${slug}`;

export async function getPosts(): Promise<PostSummary[]> {
  return client.fetch<PostSummary[]>(POSTS_QUERY, {}, { next: { tags: ["post"] } });
}

export async function getPostSlugs(): Promise<{ slug: string; updatedAt: string }[]> {
  return client.fetch(POST_SLUGS_QUERY, {}, { next: { tags: ["post"] } });
}

/** `cache` shares one fetch between generateMetadata and the page. */
export const getPost = cache(async (slug: string): Promise<Post | null> => {
  return client.fetch<Post | null>(POST_QUERY, { slug }, { next: { tags: ["post", postTag(slug)] } });
});

/** Posts in the same category(ies), newest first, excluding `post` itself. */
export async function getRelatedPosts(post: { _id: string; categoryIds: string[] }): Promise<PostSummary[]> {
  if (post.categoryIds.length === 0) return [];
  return client.fetch<PostSummary[]>(
    RELATED_POSTS_QUERY,
    { id: post._id, categoryIds: post.categoryIds },
    { next: { tags: ["post"] } },
  );
}
