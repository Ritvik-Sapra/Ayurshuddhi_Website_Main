import type { About } from "@/frontend/content/about";
import { MediaPlaceholder } from "@/frontend/components/ui/MediaPlaceholder";
import { cn } from "@/frontend/lib/cn";

type AboutHeroStoryProps = {
  story: About["story"];
  blocks: About["hero"]["story"];
  image: About["hero"]["storyImage"];
  /** Unique per instance: the section is rendered once for desktop and once for mobile. */
  headingId: string;
  className?: string;
  /** Sizing for the photo under the text: it flexes to fill the card on desktop, a fixed ratio on mobile. */
  imageClassName?: string;
};

/** The green story card: the intro copy, then Our Beginning, Our Vision and Our Mission. */
export function AboutHeroStory({
  story,
  blocks,
  image,
  headingId,
  className,
  imageClassName,
}: AboutHeroStoryProps) {
  return (
    <article
      aria-labelledby={headingId}
      className={cn("flex flex-col gap-6 bg-green p-6 text-cream", className)}
    >
      <div className="flex flex-col gap-4">
        <p className="text-small text-accent-soft">{story.eyebrow}</p>
        {/* The page's h1. Only one of the two instances is ever displayed. */}
        <h2 id={headingId} className="text-h5 lg:text-h4">
          {story.headline}
        </h2>
        <p className="text-body">{story.intro}</p>
      </div>
      {blocks.map((block) => (
        <div key={block.title} className="flex flex-col gap-3">
          <h3 className="text-h6">{block.title}</h3>
          <p className="text-body">{block.text}</p>
        </div>
      ))}
      <MediaPlaceholder
        label={image.label}
        src={image.src}
        sizes="(min-width: 768px) 30vw, 100vw"
        className={imageClassName}
      />
    </article>
  );
}
