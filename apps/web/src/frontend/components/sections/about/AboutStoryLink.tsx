import { Button } from "@/frontend/components/ui/Button";
import { MediaPlaceholder } from "@/frontend/components/ui/MediaPlaceholder";
import type { About } from "@/frontend/content/about";
import { blogUrl } from "@/shared/publicEnv";

export function AboutStoryLink({ story }: { story: About["storyLink"] }) {
  if (!blogUrl) return null;

  return (
    <section aria-labelledby="about-story-heading" className="bg-cream px-5 py-16 lg:py-20">
      <div className="mx-auto grid max-w-6xl overflow-hidden rounded-card bg-green-dark text-cream md:grid-cols-2">
        <MediaPlaceholder
          label={story.cover.label}
          src={story.cover.src}
          className="aspect-3/2 md:aspect-auto"
          sizes="(min-width: 1200px) 576px, (min-width: 768px) 50vw, 100vw"
          objectPosition="left center"
        />
        <div className="flex flex-col items-start justify-center gap-5 p-6 sm:p-8 lg:gap-6 lg:p-12">
          <p className="text-eyebrow font-semibold uppercase text-accent-soft">{story.eyebrow}</p>
          <h2 id="about-story-heading" className="text-balance text-h4 lg:text-h2">
            {story.heading}
          </h2>
          <blockquote className="border-l-2 border-accent pl-4 text-body italic lg:text-body-l">
            <p>“{story.excerpt}”</p>
          </blockquote>
          <p className="text-body">{story.description}</p>
          <Button
            href={new URL(story.path, blogUrl).href}
            className="bg-accent-soft text-green-dark hover:bg-cream focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent-soft md:min-h-11"
          >
            {story.linkLabel}
          </Button>
        </div>
      </div>
    </section>
  );
}
