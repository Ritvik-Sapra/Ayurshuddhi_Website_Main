import type { Metadata } from "next";
import { breadcrumbJsonLd } from "@/frontend/lib/jsonld";
import { pageMetadata } from "@/frontend/lib/metadata";
import { JsonLd } from "@/frontend/components/ui/JsonLd";
import { getLegalDocument } from "@/frontend/content";
import { privacyPolicy } from "@/frontend/content/legal";
import { LegalPage } from "@/frontend/components/sections/legal/LegalPage";

export const metadata: Metadata = pageMetadata({
  title: privacyPolicy.title,
  description: privacyPolicy.description,
  path: "/privacy-policy",
});

export default async function PrivacyPolicyPage() {
  const document = await getLegalDocument("privacy");
  return (
    <>
      <LegalPage document={document} />
      <JsonLd data={breadcrumbJsonLd([{ name: document.title, path: "/privacy-policy" }])} />
    </>
  );
}
