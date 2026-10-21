import type { Metadata } from "next";
import { breadcrumbJsonLd } from "@/frontend/lib/jsonld";
import { pageMetadata } from "@/frontend/lib/metadata";
import { JsonLd } from "@/frontend/components/ui/JsonLd";
import { getLegalDocument } from "@/frontend/content";
import { termsOfService } from "@/frontend/content/legal";
import { LegalPage } from "@/frontend/components/sections/legal/LegalPage";

export const metadata: Metadata = pageMetadata({
  title: termsOfService.title,
  description: termsOfService.description,
  path: "/terms",
});

export default async function TermsPage() {
  const document = await getLegalDocument("terms");
  return (
    <>
      <LegalPage document={document} />
      <JsonLd data={breadcrumbJsonLd([{ name: document.title, path: "/terms" }])} />
    </>
  );
}
