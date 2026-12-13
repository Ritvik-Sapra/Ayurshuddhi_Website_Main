import { Button } from "@/frontend/components/ui/Button";
import { MediaPlaceholder } from "@/frontend/components/ui/MediaPlaceholder";
import type { About } from "@/frontend/content/about";
import { blogUrl } from "@/shared/publicEnv";

/**
 * Advert for the AyurShuddhi Journal (the blog subdomain). Mirrors the journal's own
 * "Latest article" card: photo on one side, a light panel with the pitch and a link on the other.
 */
export function AboutJournalPromo({ journal }: { journal: About["journal"] }) {
  return (
    <section aria-labelledby="about-journal-heading" className="bg-cream px-5 pb-16 lg:pb-20">
      <div className="mx-auto grid max-w-6xl overflow-hidden rounded-card bg-white text-green-dark shadow-sm ring-1 ring-green/10 md:grid-cols-2">
        <div className="order-2 flex flex-col items-start justify-center gap-5 p-6 sm:p-8 md:order-1 lg:gap-6 lg:p-12">
          <p className="text-eyebrow font-semibold uppercase tracking-[0.2em] text-green">
            {journal.eyebrow}
          </p>
          <h2 id="about-journal-heading" className="text-balance text-h4 lg:text-h2">
            {journal.heading}
          </h2>
          <p className="text-body text-ink lg:text-body-l">{journal.body}</p>
          <ul className="flex flex-wrap gap-2" aria-label="Topics in the journal">
            {journal.topics.map((topic) => (
              <li
                key={topic}
                className="rounded-full bg-accent-soft px-3 py-1 text-small text-green-dark"
              >
                {topic}
              </li>
            ))}
          </ul>
          <Button href={blogUrl} className="md:min-h-11">
            {journal.linkLabel}
          </Button>
        </div>
        <MediaPlaceholder
          label={journal.cover.label}
          src={journal.cover.src}
          className="order-1 aspect-3/2 md:order-2 md:aspect-auto md:min-h-[26rem]"
          sizes="(min-width: 1200px) 576px, (min-width: 768px) 50vw, 100vw"
        />
      </div>
    </section>
  );
}
