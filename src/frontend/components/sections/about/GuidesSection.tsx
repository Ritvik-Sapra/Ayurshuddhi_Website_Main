"use client";

import { m, useScroll, useTransform, type MotionValue } from "framer-motion";
import { useRef } from "react";
import type { About } from "@/frontend/content/about";
import { MediaPlaceholder } from "@/frontend/components/ui/MediaPlaceholder";

/** Where each card starts (% of the stage) and how far and how much it travels by the end. */
const cards = [
  { left: 29.7, top: 25.2, x: -375, y: -157, rotate: -3 },
  { left: 68.4, top: 32.9, x: 132, y: -212, rotate: 3 },
  { left: 50.5, top: 37.5, x: 337, y: 151, rotate: -3 },
  { left: 11.8, top: 21.6, x: -128, y: 268, rotate: 3 },
];

function GuideCard({
  photo,
  config,
  progress,
}: {
  photo: About["guides"]["photos"][number];
  config: (typeof cards)[number];
  progress: MotionValue<number>;
}) {
  const x = useTransform(progress, [0, 1], [0, config.x]);
  const y = useTransform(progress, [0, 1], [0, config.y]);
  const rotate = useTransform(progress, [0, 1], [0, config.rotate]);
  return (
    <m.div
      className="absolute z-10 size-64 overflow-hidden rounded-sm"
      style={{ left: `${config.left}%`, top: `${config.top}%`, x, y, rotate }}
    >
      <MediaPlaceholder
        label={photo.label}
        src={photo.src}
        sizes="256px"
        className="absolute inset-0"
      />
    </m.div>
  );
}

/**
 * "Meet our guides". Desktop: a pinned full-screen stage where four photos start in a cluster over
 * the centred text and drift out to the corners as you scroll (linear), while the text fades in
 * and rises. Below 768px, or with reduced motion, a plain stack with no pinning.
 */
export function GuidesSection({ guides }: { guides: About["guides"] }) {
  const section = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: section,
    offset: ["start start", "end end"],
  });
  const opacity = useTransform(scrollYProgress, [0, 1], [0, 1]);
  const textY = useTransform(scrollYProgress, [0, 1], [40, 0]);

  return (
    <>
      <section
        ref={section}
        aria-labelledby="guides-heading"
        className="relative hidden h-[320vh] bg-cream text-green md:block motion-reduce:hidden"
      >
        <div className="sticky top-0 h-screen overflow-clip">
          <m.div
            className="absolute left-1/2 top-1/2 z-0 flex w-full max-w-xl -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-6 px-6 text-center"
            style={{ opacity, y: textY }}
          >
            <h2 id="guides-heading" className="text-h2">
              {guides.heading}
            </h2>
            <p className="text-body-l">{guides.body}</p>
          </m.div>
          {cards.map((config, index) => (
            <GuideCard
              key={config.left}
              photo={guides.photos[index]}
              config={config}
              progress={scrollYProgress}
            />
          ))}
        </div>
      </section>

      <section
        aria-labelledby="guides-heading-static"
        className="flex flex-col items-center gap-6 bg-cream px-5 py-16 text-center text-green md:hidden motion-reduce:flex"
      >
        <h2 id="guides-heading-static" className="text-h3">
          {guides.heading}
        </h2>
        <p className="max-w-xl text-body">{guides.body}</p>
        <div className="grid w-full max-w-xl grid-cols-2 gap-2">
          {guides.photos.map((photo) => (
            <MediaPlaceholder
              key={photo.label}
              label={photo.label}
              src={photo.src}
              sizes="50vw"
              className="aspect-square rounded-sm"
            />
          ))}
        </div>
      </section>
    </>
  );
}
