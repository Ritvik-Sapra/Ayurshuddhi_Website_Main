import type { Metadata } from "next";
import Link from "next/link";
import { statusActionClass } from "@/frontend/components/layout/StatusScreen";

export const metadata: Metadata = {
  title: "Page not found",
};

/** Figma: 404. A real "Back to Home" link, the same pill as on /maintenance, for every kind of input. */
export default function NotFound() {
  return (
    <main
      id="main"
      className="flex min-h-svh flex-col items-center justify-center bg-green px-[var(--gutter)] pb-[42px] text-center text-cream"
    >
      <h1 className="flex flex-col items-center">
        <span
          aria-hidden="true"
          className="text-[min(255px,53vw)] font-normal leading-[0.98] tracking-[-0.02em]"
        >
          404
        </span>
        <span className="sr-only">Error 404. </span>
        <span className="mt-2 text-h5 font-normal lg:text-h4">Oops! The Page Doesn’t Exist</span>
      </h1>
      <Link href="/" className={`${statusActionClass} mt-8`}>
        Back to Home
      </Link>
    </main>
  );
}
