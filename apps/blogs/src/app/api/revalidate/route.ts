import { revalidateTag } from "next/cache";
import { type NextRequest, NextResponse } from "next/server";
import { parseBody } from "next-sanity/webhook";
import { getRevalidateSecret } from "@/backend/env";
import { postTag } from "@/backend/sanity/posts";

/**
 * Sanity webhook target. Webhook projection: {_type, "slug": slug.current}
 * Trigger on create, update and delete of post, author and category documents.
 */
type WebhookBody = { _type?: string; slug?: string };

export async function POST(req: NextRequest) {
  const secret = getRevalidateSecret();
  if (!secret) return NextResponse.json({ message: "Webhook secret not configured." }, { status: 500 });

  const { isValidSignature, body } = await parseBody<WebhookBody>(req, secret);
  if (!isValidSignature) return NextResponse.json({ message: "Invalid signature." }, { status: 401 });

  // expire: 0 drops the cached entry now, so the next visit renders fresh content.
  const expireNow = { expire: 0 };
  const tags = ["post"];
  if (body?._type === "post" && body.slug) tags.push(postTag(body.slug));
  for (const tag of tags) revalidateTag(tag, expireNow);

  return NextResponse.json({ revalidated: tags });
}
