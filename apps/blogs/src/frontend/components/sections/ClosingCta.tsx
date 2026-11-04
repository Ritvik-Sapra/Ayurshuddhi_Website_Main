import { ButtonLink } from "@/frontend/components/ui/ButtonLink";
import { blogCopy } from "@/frontend/content/blog";
import { mainSitePath } from "@/frontend/lib/urls";

export function ClosingCta() {
  const { closingCta } = blogCopy;
  return (
    <aside className="rounded-card bg-green p-8 text-cream md:p-10">
      <h2 className="text-h5">{closingCta.heading}</h2>
      <p className="mt-3 max-w-prose text-body-l">{closingCta.text}</p>
      <ButtonLink href={mainSitePath("/book")} variant="accent" className="mt-6">
        {closingCta.button}
      </ButtonLink>
    </aside>
  );
}
