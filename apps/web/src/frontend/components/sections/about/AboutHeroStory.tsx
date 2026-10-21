import type { About } from "@/frontend/content/about";
import { cn } from "@/frontend/lib/cn";

type AboutHeroStoryProps = {
  story: About["story"];
  blocks: About["hero"]["story"];
  /** Unique per instance: the section is rendered once for desktop and once for mobile. */
  headingId: string;
  className?: string;
};

/** The green story card: the intro copy, then Our Beginning, Our Vision and Our Mission. */
export function AboutHeroStory({ story, blocks, headingId, className }: AboutHeroStoryProps) {
  return (
    <article
      aria-labelledby={headingId}
      className={cn("flex flex-col gap-6 bg-green p-6 text-cream", className)}
    >
      <div className="flex flex-col gap-4">
        <p className="text-small text-accent-soft">{story.eyebrow}</p>
        {/* The page's h1. Only one of the two instances is ever displayed. */}
        <h1 id={headingId} className="text-h5 lg:text-h4">
          {story.headline}
        </h1>
        <p className="text-body">{story.intro}</p>
      </div>
      {blocks.map((block) => (
        <div key={block.title} className="flex flex-col gap-3">
          <h2 className="text-h6">{block.title}</h2>
          <p className="text-body">{block.text}</p>
        </div>
      ))}
    </article>
  );
}
