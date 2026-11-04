import { blogCopy } from "@/frontend/content/blog";
import type { Heading } from "@/frontend/lib/headings";

const MIN_HEADINGS = 3;

function Links({ headings }: { headings: Heading[] }) {
  return (
    <ol className="flex flex-col">
      {headings.map((heading) => (
        <li key={heading.id}>
          <a
            href={`#${heading.id}`}
            className="inline-flex min-h-11 items-center text-body text-green underline-offset-4 hover:text-green-dark hover:underline"
          >
            {heading.text}
          </a>
        </li>
      ))}
    </ol>
  );
}

/**
 * In-page contents for posts with three or more h2 headings. A collapsed <details> on phones, an
 * open list from 768px. Only one is visible at a time, so only one nav is in the accessibility tree.
 */
export function TableOfContents({ headings }: { headings: Heading[] }) {
  if (headings.length < MIN_HEADINGS) return null;
  const label = blogCopy.post.contents;
  return (
    <div className="rounded-card bg-cream">
      <details className="group md:hidden">
        <summary className="flex min-h-11 cursor-pointer items-center px-6 py-2 text-body font-semibold text-green-dark">
          {label}
        </summary>
        <nav aria-label={label} className="px-6 pb-4">
          <Links headings={headings} />
        </nav>
      </details>
      <nav aria-label={label} className="hidden p-6 md:block">
        <p className="text-small font-semibold uppercase tracking-(--tracking-label) text-green-dark">
          {label}
        </p>
        <div className="mt-2">
          <Links headings={headings} />
        </div>
      </nav>
    </div>
  );
}
