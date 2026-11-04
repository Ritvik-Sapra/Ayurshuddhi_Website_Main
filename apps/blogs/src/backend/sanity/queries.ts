import "server-only";

const image = (field: string) => `{
  "src": ${field}.asset->url,
  "width": ${field}.asset->metadata.dimensions.width,
  "height": ${field}.asset->metadata.dimensions.height,
  "lqip": ${field}.asset->metadata.lqip,
  "alt": ${field}.alt,
  "hotspot": ${field}.hotspot{x, y}
}`;

const summary = `
  _id,
  title,
  "slug": slug.current,
  excerpt,
  publishedAt,
  "coverImage": ${image("coverImage")},
  "category": categories[0]->title
`;

const postFilter = `_type == "post" && defined(slug.current) && defined(coverImage.asset)`;

export const POSTS_QUERY = `*[${postFilter}] | order(publishedAt desc) {${summary}}`;

export const POST_SLUGS_QUERY = `*[${postFilter}] | order(publishedAt desc) {
  "slug": slug.current,
  "updatedAt": _updatedAt
}`;

export const POST_QUERY = `*[${postFilter} && slug.current == $slug][0] {
  ${summary},
  "updatedAt": _updatedAt,
  body[] {
    ...,
    _type == "bodyImage" => { "image": ${image("@")} }
  },
  "author": author->{
    name, role, bio,
    "image": ${image("image")}
  },
  "categories": categories[]->{ title, "slug": slug.current },
  reviewedBy,
  "seo": {
    "metaTitle": seo.metaTitle,
    "metaDescription": seo.metaDescription,
    "ogImage": seo.ogImage.asset->url
  }
}`;
