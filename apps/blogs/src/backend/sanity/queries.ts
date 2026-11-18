import "server-only";

const image = (field: string) => `select(
  defined(${field}.asset->url) && ${field}.asset->metadata.dimensions.width > 0 && ${field}.asset->metadata.dimensions.height > 0 => {
  "src": ${field}.asset->url,
  "width": ${field}.asset->metadata.dimensions.width,
  "height": ${field}.asset->metadata.dimensions.height,
  "lqip": ${field}.asset->metadata.lqip,
  "alt": ${field}.alt,
  "hotspot": ${field}.hotspot{x, y}
  }, null)`;

const summary = `
  _id,
  title,
  "slug": slug.current,
  excerpt,
  publishedAt,
  "coverImage": ${image("coverImage")},
  "category": categories[0]->title,
  "wordCount": count(string::split(coalesce(pt::text(body), ""), " "))
`;

const postFilter = `_type == "post" && defined(slug.current)`;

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
    name, role, bio, isOrganization,
    "image": ${image("image")}
  },
  "categories": coalesce(categories[]->{ title, "slug": slug.current }, []),
  "categoryIds": coalesce(categories[]._ref, []),
  reviewedBy,
  "seo": {
    "metaTitle": seo.metaTitle,
    "metaDescription": seo.metaDescription,
    "ogImage": seo.ogImage.asset->url
  }
}`;

/** Up to three other posts sharing a category with the current one. */
export const RELATED_POSTS_QUERY = `*[${postFilter} && _id != $id && count(categories[]._ref[@ in $categoryIds]) > 0]
  | order(publishedAt desc) [0...3] {${summary}}`;
