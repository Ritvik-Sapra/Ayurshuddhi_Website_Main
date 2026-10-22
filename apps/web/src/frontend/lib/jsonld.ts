import type {
  BreadcrumbList,
  MedicalClinic,
  Physician,
  PostalAddress,
  Service,
  WithContext,
} from "schema-dts";
import type { About } from "@/frontend/content/about";
import type { ServiceDetail } from "@/frontend/content/services";
import { site } from "@/frontend/content/site";

/*
 * schema.org data for search engines, built from the content files (never hand-copied) and typed
 * with schema-dts, so a wrong property or type fails the typecheck. All URLs are absolute on the
 * production origin (NEXT_PUBLIC_SITE_URL).
 */

/** One id for the clinic, so the physician and every service point at the same organisation. */
const CLINIC_ID = `${site.url}/#clinic`;

const absolute = (path: string) => (path === "/" ? site.url : `${site.url}${path}`);

const address: PostalAddress = {
  "@type": "PostalAddress",
  streetAddress: site.address.street,
  addressLocality: site.address.locality,
  addressRegion: site.address.region,
  postalCode: site.address.postalCode,
  addressCountry: site.address.country,
};

/** The clinic's social profiles that have been set (content/site.ts). */
const sameAs = Object.values(site.social).filter((url): url is string => Boolean(url));

/** The clinic: home and contact pages. */
export function clinicJsonLd(): WithContext<MedicalClinic> {
  return {
    "@context": "https://schema.org",
    "@type": "MedicalClinic",
    "@id": CLINIC_ID,
    name: site.name,
    description: site.description,
    url: absolute("/"),
    logo: absolute("/brand/ayurshuddhi-logo-full.svg"),
    telephone: site.phone,
    email: site.email,
    address,
    ...(site.geo
      ? {
          geo: {
            "@type": "GeoCoordinates",
            latitude: site.geo.latitude,
            longitude: site.geo.longitude,
          },
        }
      : {}),
    openingHoursSpecification: site.hours.map((row) => ({
      "@type": "OpeningHoursSpecification",
      dayOfWeek: row.days,
      opens: row.opens,
      closes: row.closes,
    })),
    ...(sameAs.length ? { sameAs } : {}),
  };
}

/** The practitioner: /about. */
export function physicianJsonLd(practitioner: About["practitioner"]): WithContext<Physician> {
  return {
    "@context": "https://schema.org",
    "@type": "Physician",
    "@id": `${absolute("/about")}#practitioner`,
    name: practitioner.name,
    description: `${practitioner.title}. ${practitioner.bio}`,
    url: absolute("/about"),
    ...(practitioner.portrait.src ? { image: practitioner.portrait.src } : {}),
    telephone: site.phone,
    address,
    parentOrganization: { "@id": CLINIC_ID },
  };
}

/** One service: each /[service] page. */
export function serviceJsonLd(service: ServiceDetail): WithContext<Service> {
  return {
    "@context": "https://schema.org",
    "@type": "Service",
    name: service.title,
    serviceType: service.title,
    description: service.metaDescription,
    url: absolute(`/${service.slug}`),
    provider: { "@type": "MedicalClinic", "@id": CLINIC_ID, name: site.name, url: absolute("/") },
    areaServed: { "@type": "City", name: site.address.locality },
  };
}

/** Home, then `trail` (each page's name and path), for inner pages. */
export function breadcrumbJsonLd(
  trail: readonly { name: string; path: string }[],
): WithContext<BreadcrumbList> {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [{ name: "Home", path: "/" }, ...trail].map((crumb, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: crumb.name,
      item: absolute(crumb.path),
    })),
  };
}

/** Serialises JSON-LD safely for inlining in a <script> tag. */
export function jsonLdString(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
