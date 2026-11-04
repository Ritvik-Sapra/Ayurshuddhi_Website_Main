import { ButtonLink } from "@/frontend/components/ui/ButtonLink";
import { blogCopy } from "@/frontend/content/blog";

export default function NotFound() {
  const { notFound } = blogCopy;
  return (
    <section className="mx-auto w-full max-w-3xl px-(--gutter) py-20 text-center lg:py-32">
      <h1 className="text-h4 text-green-dark md:text-h2">{notFound.title}</h1>
      <p className="mt-4 text-body-l text-ink">{notFound.text}</p>
      <ButtonLink href="/" className="mt-8">
        {notFound.cta}
      </ButtonLink>
    </section>
  );
}
