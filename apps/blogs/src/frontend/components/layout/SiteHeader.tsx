import Image from "next/image";
import Link from "next/link";
import { navCopy } from "@/frontend/content/blog";
import { mainSitePath } from "@/frontend/lib/urls";
import { site } from "@/frontend/content/site";
import { ButtonLink } from "@/frontend/components/ui/ButtonLink";

export function SiteHeader() {
  return (
    <header className="border-b border-green/15 bg-white">
      <div className="mx-auto flex w-full max-w-6xl py-3 items-center justify-between gap-4 px-(--gutter)">
        <Link href="/" className="shrink-0">
          <Image
            src="/brand/ayurshuddhi-logo-horizontal-green.svg"
            alt={navCopy.logoAlt}
            width={192}
            height={64}
            unoptimized
            priority
            className="h-16 w-auto md:h-24"
          />
        </Link>
        <nav aria-label="Main site" className="flex items-center gap-3 md:gap-4">
          <a
            href={site.mainUrl}
            className="hidden min-h-11 items-center whitespace-nowrap text-body font-semibold text-green hover:text-green-dark nav:inline-flex"
          >
            {navCopy.mainSite}
          </a>
          <ButtonLink href={mainSitePath("/book")}>
            <span className="nav:hidden">{navCopy.bookShort}</span>
            <span className="hidden nav:inline">{navCopy.book}</span>
          </ButtonLink>
        </nav>
      </div>
    </header>
  );
}
