import { jsonLdString } from "@/frontend/lib/jsonld";

/** schema.org data for search engines (builders in lib/jsonld.ts). */
export function JsonLd({ data }: { data: object }) {
  return (
    <script
      type="application/ld+json"
      // Static, server-generated data: safe to inline.
      dangerouslySetInnerHTML={{ __html: jsonLdString(data) }}
    />
  );
}
