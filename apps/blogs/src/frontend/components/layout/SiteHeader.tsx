import Image from "next/image";
import Link from "next/link";
import { navCopy } from "@/frontend/content/blog";
import { mainSitePath } from "@/frontend/lib/urls";
import { site } from "@/frontend/content/site";
import { ButtonLink } from "@/frontend/components/ui/ButtonLink";

export function SiteHeader() {
  return (
    <header className="border-b border-green/15 bg-white">
      <div className="mx-auto flex w-full py-3 max-w-6xl items-center justify-between gap-4 px-(--gutter)">
        <Link href="/" aria-label={navCopy.homeLabel} className="shrink-0">
          <Image
            src="/brand/ayurshuddhi-logo-horizontal-green.svg"
            alt={site.mainSiteName}
            width={252}
            height={84}
            unoptimized
            priority
            className="h-21 w-auto md:h-30"
          />
        </Link>
        <nav aria-label="Main site" className="flex items-center gap-4">
          <a
            href={site.mainUrl}
            className="hidden min-h-11 items-center text-body font-semibold text-green hover:text-green-dark sm:inline-flex"
          >
            {navCopy.mainSite}
          </a>
          <ButtonLink href={mainSitePath("/book")}>{navCopy.book}</ButtonLink>
        </nav>
      </div>
    </header>
  );
}
