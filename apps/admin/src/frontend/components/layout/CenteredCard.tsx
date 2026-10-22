import Image from "next/image";
import type { ReactNode } from "react";
import { site } from "@/frontend/content/site";

/** A narrow card on a plain page, for the pages outside the admin shell (sign-in, 403, 404). */
export function CenteredCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main
      id="main"
      className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-6 px-4 py-14"
    >
      <div className="flex items-center gap-2 font-semibold">
        <Image src={site.mark.src} alt="" width={site.mark.size} height={site.mark.size} priority />
        {site.name}
      </div>
      <h1 className="text-title font-semibold">{title}</h1>
      {children}
    </main>
  );
}
