import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPost, getPostSlugs } from "@/backend/sanity/posts";
import { PostBody } from "@/frontend/components/sections/PostBody";
import { PostFooter } from "@/frontend/components/sections/PostFooter";
import { PostHeader } from "@/frontend/components/sections/PostHeader";
import { blogCopy } from "@/frontend/content/blog";
import { articleJsonLd, jsonLdString } from "@/frontend/lib/jsonld";
import { postMetadata, shareImageUrl } from "@/frontend/lib/metadata";

export const revalidate = 86400;

export async function generateStaticParams() {
  return (await getPostSlugs()).map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/[slug]">): Promise<Metadata> {
  const post = await getPost((await params).slug);
  return post ? postMetadata(post) : {};
}

export default async function PostPage({ params }: PageProps<"/[slug]">) {
  const post = await getPost((await params).slug);
  if (!post) notFound();

  return (
    <article className="py-10 lg:py-14">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdString(articleJsonLd(post, shareImageUrl(post))) }}
      />
      <div className="mx-auto w-full max-w-4xl px-(--gutter)">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center text-body font-semibold text-green hover:text-green-dark"
        >
          &larr; {blogCopy.post.backToAll}
        </Link>
        <PostHeader post={post} />
        <div className="mx-auto mt-10 flex max-w-3xl flex-col gap-12">
          <PostBody body={post.body ?? []} />
          <PostFooter author={post.author} />
        </div>
      </div>
    </article>
  );
}
