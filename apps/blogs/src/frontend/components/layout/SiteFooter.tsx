import Image from "next/image";
import { navCopy } from "@/frontend/content/blog";
import { blogCopy } from "@/frontend/content/blog";
import { mainSitePath } from "@/frontend/lib/urls";

export function SiteFooter() {
  const { footer } = navCopy;
  return (
    <footer className="bg-footer text-cream">
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-(--gutter) py-14 md:grid-cols-2">
        <div>
          <Image
            src="/brand/ayurshuddhi-logo-horizontal-cream.svg"
            alt="AyurshuddhiWellness"
            width={126}
            height={42}
            unoptimized
          />
          <p className="mt-4 max-w-xs text-body text-footer-meta">{footer.tagline}</p>
        </div>
        <nav aria-label={footer.exploreLabel}>
          <p className="text-eyebrow font-semibold uppercase tracking-(--tracking-label) text-footer-heading">
            {footer.exploreLabel}
          </p>
          <ul className="mt-4 flex flex-col">
            {footer.links.map((link) => (
              <li key={link.path}>
                <a
                  href={mainSitePath(link.path)}
                  className="inline-flex min-h-11 items-center text-body hover:text-accent"
                >
                  {link.label}
                </a>
              </li>
            ))}
            <li>
              <a
                href="/rss.xml"
                className="inline-flex min-h-11 items-center text-body hover:text-accent"
              >
                {blogCopy.rss.linkLabel}
              </a>
            </li>
          </ul>
        </nav>
      </div>
      <p className="mx-auto w-full max-w-6xl px-(--gutter) pb-8 text-small text-footer-meta">
        &copy; {new Date().getFullYear()} {footer.rights}
      </p>
    </footer>
  );
}
