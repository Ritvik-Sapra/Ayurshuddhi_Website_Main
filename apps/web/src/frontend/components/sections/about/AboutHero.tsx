"use client";

import { m, useScroll, useTransform } from "framer-motion";
import { useRef } from "react";
import type { About, GalleryImage } from "@/frontend/content/about";
import { AboutHeroStory } from "@/frontend/components/sections/about/AboutHeroStory";
import { DragScroll } from "@/frontend/components/ui/DragScroll";
import { MediaPlaceholder } from "@/frontend/components/ui/MediaPlaceholder";

type AboutHeroProps = {
  hero: About["hero"];
  story: About["story"];
};

function Column({ photos, grow }: { photos: GalleryImage[]; grow: number }) {
  return (
    <div className="flex min-h-0 flex-col gap-2" style={{ flex: `${grow} 1 0` }}>
      {photos.map((photo) => (
        <MediaPlaceholder
          key={photo.label}
          label={photo.label}
          src={photo.src}
          sizes="(min-width: 768px) 50vw, 50vw"
          objectPosition={photo.focus}
          className="min-h-0"
          style={{ flex: `${photo.grow ?? 1} 1 0` }}
        />
      ))}
    </div>
  );
}

/**
 * The About hero. Desktop: a pinned photo collage on the brand orange. After a stretch with no
 * movement the left and centre columns slide left and the right column slides right (linear,
 * scroll-linked), and the green story card scrolls up into the gap over the pinned collage; the
 * collage then unpins. Below 768px, or with reduced motion, a plain stack with no pinning.
 */
export function AboutHero({ hero, story }: AboutHeroProps) {
  const driver = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: driver,
    offset: ["start end", "start start"],
  });
  const groupX = useTransform(scrollYProgress, [0, 1], ["0vw", "-14.4vw"]);
  const rightX = useTransform(scrollYProgress, [0, 1], ["0vw", "13.9vw"]);
  const all = [...hero.left, ...hero.center, ...hero.right];

  return (
    <>
      {/* Desktop: pinned collage that splits open. overflow-x: clip, never hidden, so sticky works. */}
      <section className="relative hidden overflow-x-clip bg-cream motion-safe:md:block">
        <div className="sticky top-0 z-0 h-[1320px]">
          <div className="flex h-full gap-2">
            <m.div className="flex gap-2" style={{ x: groupX, flex: "76.5 1 0" }}>
              <Column photos={hero.left} grow={27.8} />
              <Column photos={hero.center} grow={48.7} />
            </m.div>
            <m.div className="flex" style={{ x: rightX, flex: "22.2 1 0" }}>
              <Column photos={hero.right} grow={1} />
            </m.div>
          </div>
        </div>
        <div ref={driver} aria-hidden="true" className="h-screen" />
        <div className="relative h-[1272px]">
          <AboutHeroStory
            story={story}
            blocks={hero.story}
            image={hero.storyImage}
            headingId="about-hero-heading"
            className="absolute left-[63%] top-0 z-10 h-full w-[28%] overflow-clip"
            imageClassName="-mx-6 -mb-6 min-h-40 flex-1"
          />
        </div>
      </section>

      {/*
        Mobile and reduced motion: photos, then the card, no pinning. On phones the photos are one
        swipeable row (under a screen tall), so the heading shows on the first screen; from md up
        (reduced motion) a two-column grid.
      */}
      <section className="bg-cream motion-safe:md:hidden">
        <DragScroll
          label="Photo gallery"
          className="flex snap-x snap-mandatory gap-2 overflow-x-auto md:grid md:grid-cols-2 md:overflow-visible"
        >
          {all.map((photo, index) => (
            <MediaPlaceholder
              key={photo.label}
              label={photo.label}
              src={photo.src}
              // The first photo is on the first screen on phones: the page's LCP image.
              preload={index === 0}
              sizes="(min-width: 768px) 50vw, 75vw"
              className="aspect-square w-3/4 shrink-0 snap-start md:w-auto"
            />
          ))}
        </DragScroll>
        <AboutHeroStory
          story={story}
          blocks={hero.story}
          image={hero.storyImage}
          headingId="about-hero-heading-static"
          className="mt-2 px-5 py-10"
          imageClassName="-mx-5 -mb-10 mt-2 aspect-[4/3]"
        />
      </section>
    </>
  );
}
