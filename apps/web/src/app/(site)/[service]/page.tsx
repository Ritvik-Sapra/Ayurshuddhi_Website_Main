import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getServiceDetail } from "@/frontend/content";
import { bookingImageSrc, serviceStripSrc } from "@/frontend/content/services";
import { site } from "@/frontend/content/site";
import { breadcrumbJsonLd, serviceJsonLd } from "@/frontend/lib/jsonld";
import { pageMetadata } from "@/frontend/lib/metadata";
import { JsonLd } from "@/frontend/components/ui/JsonLd";
import { SERVICE_SLUGS } from "@ayurshuddhi/shared/services";
import { BookingStarter } from "@/frontend/components/sections/service/BookingStarter";
import { ServiceFaq } from "@/frontend/components/sections/service/ServiceFaq";
import { ServiceIntro } from "@/frontend/components/sections/service/ServiceIntro";

// Only the services in packages/shared/src/services.ts exist; anything else is a 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return SERVICE_SLUGS.map((service) => ({ service }));
}

export async function generateMetadata({ params }: PageProps<"/[service]">): Promise<Metadata> {
  const { service } = await params;
  const detail = await getServiceDetail(service);
  if (!detail) return {};
  // "<Service> in Greater Noida | AyurshuddhiWellness" (the brand comes from the layout's template).
  return pageMetadata({
    title: `${detail.title} in ${site.address.locality}`,
    description: detail.metaDescription,
    path: `/${detail.slug}`,
  });
}

/** Figma: Service (Ayurveda / Panchakarma). One template driven by content/services.ts. */
export default async function ServicePage({ params }: PageProps<"/[service]">) {
  const { service } = await params;
  const detail = await getServiceDetail(service);
  if (!detail) notFound();

  return (
    <>
      <ServiceIntro
        title={detail.title}
        intro={detail.intro}
        imageSrc={serviceStripSrc}
        imageLabel={`Herbs, oils and a mortar and pestle for ${detail.title}`}
      />
      <ServiceFaq items={detail.faq} />
      <BookingStarter
        service={detail.slug}
        imageLabel={`${detail.title} consultation room`}
        imageSrc={bookingImageSrc}
      />
      <JsonLd data={serviceJsonLd(detail)} />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Services", path: "/services" },
          { name: detail.title, path: `/${detail.slug}` },
        ])}
      />
    </>
  );
}
