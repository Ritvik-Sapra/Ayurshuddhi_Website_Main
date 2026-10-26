import { SectionSkeleton } from "@/frontend/components/ui/Skeleton";

/** Shown at once while a page of the panel renders (inside the layout's header and tabs). */
export default function Loading() {
  return <SectionSkeleton blocks={4} />;
}
