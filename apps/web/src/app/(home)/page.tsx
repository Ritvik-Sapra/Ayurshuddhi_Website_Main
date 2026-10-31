import type { Metadata } from "next";
import Link from "next/link";
import { footer } from "@/frontend/content/footer";
import { home } from "@/frontend/content/home";
import { site } from "@/frontend/content/site";
import { clinicJsonLd } from "@/frontend/lib/jsonld";
import { pageMetadata } from "@/frontend/lib/metadata";
import { JsonLd } from "@/frontend/components/ui/JsonLd";
import { GlassCta } from "@/frontend/components/ui/GlassCta";
import { HeroPoster } from "@/frontend/components/ui/HeroPoster";
import { BackgroundVideo } from "@/frontend/components/ui/BackgroundVideo";
import { HomeIntro } from "@/frontend/components/layout/HomeIntro";

export const metadata: Metadata = pageMetadata({
  title: { absolute: `${site.name}: Ayurveda & Naturopathy in Greater Noida` },
  description: site.description,
  path: "/",
});

/** Figma: Home. Full-screen video hero with the headline and one featured service card. */
export default function HomePage() {
  const { hero, cta, headline, subhead } = home;
  return (
    <>
      <HomeIntro />
      <JsonLd data={clinicJsonLd()} />
      <main
        id="main"
        // Phones: exactly one screen tall, so the headline and Book Now are in the first view (the
        // 844px floor is for md up). Short landscape: headline and CTA side by side, smaller type.
        className={`relative isolate flex min-h-svh flex-col justify-end gap-8 overflow-hidden bg-placeholder-dark px-[var(--nav-inset)] pb-8 md:min-h-[max(844px,100svh)] lg:block lg:min-h-[max(900px,100svh)] lg:p-0 short:flex short:min-h-svh short:flex-row short:items-end short:justify-between short:gap-6 short:px-[var(--nav-inset)] short:pt-20 short:pb-6`}
      >
        {/* Background: poster (LCP) with the video fading in over it. Flat placeholder until media is added. */}
        <div aria-hidden={hero.posterSrc ? undefined : true} className="absolute inset-0 -z-10">
          {hero.posterSrc ? (
            <HeroPoster src={hero.posterSrc} mobileSrc={hero.posterMobileSrc} alt={hero.posterAlt} />
          ) : (
            <div className="size-full bg-gradient-to-b from-placeholder-dark via-placeholder-dark to-green-dark/60" />
          )}
          <BackgroundVideo sources={hero.videoSources} />
          <div className="absolute inset-0 bg-gradient-to-t from-black/25 via-transparent to-transparent" />
          <div className="hero-scrim absolute inset-0" />
        </div>

        <div className="home-reveal flex flex-col gap-4 lg:absolute lg:bottom-40 lg:left-[var(--nav-inset)] lg:gap-6 short:static short:gap-2">
          <h1 className="hero-headline text-display text-cream short:text-h4">{headline}</h1>
          <p className="hero-sub max-w-md text-pretty text-body text-cream/80">{subhead}</p>
        </div>

        <div className="home-reveal home-reveal--late mb-16 lg:absolute lg:bottom-40 lg:right-[var(--nav-inset)] lg:mb-0 short:static short:mb-0 short:shrink-0">
          <GlassCta href={cta.href} className="w-full lg:w-auto short:w-auto">
            {cta.label}
          </GlassCta>
        </div>
      </main>
      {/* Plain, visible links to the legal pages (the home page has no footer). */}
      <nav aria-label="Legal" className="bg-footer px-(--nav-inset)">
        <ul className="mx-auto flex max-w-7xl flex-wrap justify-center gap-x-6">
          {footer.legal.map((link) => (
            <li key={link.label}>
              <Link
                href={link.href}
                className="inline-flex min-h-11 items-center text-small text-footer-meta hover:text-cream focus-visible:text-cream"
              >
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
