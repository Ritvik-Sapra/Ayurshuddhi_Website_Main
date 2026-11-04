import "server-only";
import { cache } from "react";
import type { Post, PostSummary } from "@/shared/post";
import { client } from "./client";
import { POST_QUERY, POST_SLUGS_QUERY, POSTS_QUERY } from "./queries";

/** Tags the Sanity webhook revalidates (see api/revalidate): "post" for lists, "post:<slug>" per page. */
export const postTag = (slug: string) => `post:${slug}`;

export async function getPosts(): Promise<PostSummary[]> {
  return client.fetch<PostSummary[]>(POSTS_QUERY, {}, { next: { tags: ["post"] } });
}

export async function getPostSlugs(): Promise<{ slug: string; updatedAt: string }[]> {
  return client.fetch(POST_SLUGS_QUERY, {}, { next: { tags: ["post"] } });
}

/** `cache` shares one fetch between generateMetadata and the page. */
export const getPost = cache(async (slug: string): Promise<Post | null> => {
  return client.fetch<Post | null>(POST_QUERY, { slug }, { next: { tags: [postTag(slug)] } });
});
