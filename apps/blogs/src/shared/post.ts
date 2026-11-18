import type { PortableTextBlock } from "@portabletext/types";

/** A Sanity image resolved by GROQ: CDN url, pixel size, blur placeholder and focal point. */
export type SanityImageData = {
  src: string;
  width: number;
  height: number;
  alt?: string;
  lqip?: string;
  hotspot?: { x: number; y: number };
};

export type PostCategory = { title: string; slug?: string };

export type PostSummary = {
  _id: string;
  title: string;
  slug: string;
  excerpt: string;
  publishedAt: string;
  coverImage: SanityImageData | null;
  category?: string;
  /** Words in the Portable Text body, for the reading time. */
  wordCount: number;
};

export type PostAuthor = {
  name: string;
  isOrganization?: boolean;
  role?: string;
  bio?: string;
  image?: SanityImageData | null;
};

/** Custom Portable Text blocks (names match apps/studio/schemaTypes/blockContent.ts). */
export type BodyImageBlock = {
  _type: "bodyImage";
  _key: string;
  alt: string;
  caption?: string;
  image?: SanityImageData | null;
};
export type CalloutBlock = {
  _type: "callout";
  _key: string;
  tone: "info" | "caution";
  text: string;
};
export type CtaBlock = {
  _type: "cta";
  _key: string;
  heading: string;
  text?: string;
  buttonLabel: string;
  serviceSlug: string;
};
export type PostBody = (PortableTextBlock | BodyImageBlock | CalloutBlock | CtaBlock)[];

export type Post = PostSummary & {
  updatedAt: string;
  body: PostBody;
  author: PostAuthor;
  categories: PostCategory[];
  categoryIds: string[];
  reviewedBy?: string;
  seo: { metaTitle?: string; metaDescription?: string; ogImage?: string };
};
