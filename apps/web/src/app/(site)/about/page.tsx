import type { Metadata } from "next";
import { breadcrumbJsonLd, physicianJsonLd } from "@/frontend/lib/jsonld";
import { pageMetadata } from "@/frontend/lib/metadata";
import { JsonLd } from "@/frontend/components/ui/JsonLd";
import { getAbout } from "@/frontend/content";
// import { AboutHero } from "@/frontend/components/sections/about/AboutHero";
import { AboutStoryLink } from "@/frontend/components/sections/about/AboutStoryLink";
import { AboutJournalPromo } from "@/frontend/components/sections/about/AboutJournalPromo";
import { AboutPractitioner } from "@/frontend/components/sections/about/AboutPractitioner";
import { AboutTestimonials } from "@/frontend/components/sections/about/AboutTestimonials";

export const metadata: Metadata = pageMetadata({
  title: "About Us",
  description:
    "The story behind AyurshuddhiWellness: classical Ayurveda delivered with care, a root-cause approach, and Acharya Abbhiraath Singh, Nadi Vaidya and Ayurvedacharya.",
  path: "/about",
});

/** About. Practitioner, story link, journal promo and client testimonials. */
export default async function AboutPage() {
  const about = await getAbout();
  return (
    <>
      <AboutPractitioner practitioner={about.practitioner} />
      {/* <AboutHero hero={about.hero} story={about.story} /> */}
      <AboutStoryLink story={about.storyLink} />
      <AboutJournalPromo journal={about.journal} />
      <AboutTestimonials testimonials={about.testimonials} intro={about.testimonialsIntro} />
      <JsonLd data={physicianJsonLd(about.practitioner)} />
      <JsonLd data={breadcrumbJsonLd([{ name: "About Us", path: "/about" }])} />
    </>
  );
}
