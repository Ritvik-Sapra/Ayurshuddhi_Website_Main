import { PortableText, type PortableTextComponents } from "@portabletext/react";
import type { PortableTextBlock } from "@portabletext/types";
import { blogCopy } from "@/frontend/content/blog";
import { ButtonLink } from "@/frontend/components/ui/ButtonLink";
import { SanityImage } from "@/frontend/components/ui/SanityImage";
import { mainSitePath } from "@/frontend/lib/urls";
import type { PostBody as PostBodyValue } from "@/shared/post";

function buildComponents(idByKey: Map<string, string>): PortableTextComponents {
  return {
    block: {
      normal: ({ children }) => <p className="text-body-l text-ink">{children}</p>,
      h2: ({ children, value }) => (
        <h2
          id={idByKey.get(value._key ?? "")}
          className="mt-6 scroll-mt-24 text-h5 text-green-dark"
        >
          {children}
        </h2>
      ),
      h3: ({ children }) => <h3 className="mt-4 text-h6 text-green-dark">{children}</h3>,
      blockquote: ({ children }) => (
        <blockquote className="border-l-4 border-accent pl-6 font-heading text-h6 text-green-dark">
          {children}
        </blockquote>
      ),
    },
    list: {
      bullet: ({ children }) => (
        <ul className="list-disc space-y-2 pl-6 text-body-l text-ink">{children}</ul>
      ),
      number: ({ children }) => (
        <ol className="list-decimal space-y-2 pl-6 text-body-l text-ink">{children}</ol>
      ),
    },
    marks: {
      link: ({ value, children }) => (
        <a
          href={value?.href}
          className="font-semibold underline underline-offset-4 hover:text-green-dark"
        >
          {children}
        </a>
      ),
    },
    types: {
      bodyImage: ({ value }) =>
        value.image ? (
          <figure className="my-4">
            <SanityImage
              image={value.image}
              alt={value.alt}
              sizes="(min-width: 768px) 768px, 100vw"
              className="h-auto w-full rounded-card"
            />
            {value.caption && (
              <figcaption className="mt-3 text-small text-green">{value.caption}</figcaption>
            )}
          </figure>
        ) : null,
      callout: ({ value }) => (
        <aside
          className={`rounded-card border-l-4 p-6 ${
            value.tone === "caution" ? "border-accent bg-accent-soft" : "border-green bg-cream"
          }`}
        >
          <p className="text-small font-semibold uppercase tracking-(--tracking-label) text-green-dark">
            {blogCopy.callout[value.tone === "caution" ? "caution" : "info"]}
          </p>
          <p className="mt-2 text-body-l text-ink">{value.text}</p>
        </aside>
      ),
      cta: ({ value }) => (
        <aside className="my-4 rounded-card bg-green p-8 text-cream">
          <h2 className="text-h5">{value.heading}</h2>
          {value.text && <p className="mt-3 text-body-l">{value.text}</p>}
          <ButtonLink
            href={mainSitePath(`/${value.serviceSlug}`)}
            variant="accent"
            className="mt-6"
          >
            {value.buttonLabel}
          </ButtonLink>
        </aside>
      ),
    },
  };
}

export function PostBody({ body, idByKey }: { body: PostBodyValue; idByKey: Map<string, string> }) {
  return (
    <div className="flex flex-col gap-6">
      <PortableText value={body as PortableTextBlock[]} components={buildComponents(idByKey)} />
    </div>
  );
}
