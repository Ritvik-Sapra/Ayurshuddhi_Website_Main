import type { Metadata } from "next";
import { getAbout } from "@/frontend/content";
import { AboutHero } from "@/frontend/components/sections/about/AboutHero";
import { GuidesSection } from "@/frontend/components/sections/about/GuidesSection";
import { AboutPractitioner } from "@/frontend/components/sections/about/AboutPractitioner";
import { AboutTestimonials } from "@/frontend/components/sections/about/AboutTestimonials";

export const metadata: Metadata = {
  title: "About Us",
  description:
    "The story behind AyurshuddhiWellness: classical Ayurveda delivered with care, a root-cause approach, and Acharya Abbhiraath Singh, Nadi Vaidya and Ayurvedacharya.",
  alternates: { canonical: "/about" },
};

/** Figma: About. Scroll-split hero, guides, practitioner and client testimonials. */
export default async function AboutPage() {
  const about = await getAbout();
  return (
    <>
      <AboutHero hero={about.hero} story={about.story} />
      <GuidesSection guides={about.guides} />
      <AboutPractitioner practitioner={about.practitioner} />
      <AboutTestimonials testimonials={about.testimonials} intro={about.testimonialsIntro} />
    </>
  );
}
