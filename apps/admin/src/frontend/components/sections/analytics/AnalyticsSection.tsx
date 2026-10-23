import type { ReactNode } from "react";
import { InfoPanel } from "@/frontend/components/ui/InfoPanel";

/** A titled block of the Analytics page. When its source failed, a vanilla notice replaces the content. */
export function AnalyticsSection({
  title,
  notice,
  children,
}: {
  title: string;
  notice: string | null;
  children: ReactNode;
}) {
  return (
    <section aria-label={title} className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold">{title}</h2>
      {notice ? (
        <InfoPanel>
          <p>{notice}</p>
        </InfoPanel>
      ) : (
        children
      )}
    </section>
  );
}
