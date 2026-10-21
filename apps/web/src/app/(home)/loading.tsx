import { HomeSkeleton } from "@/frontend/components/skeletons/Skeletons";

// Scoped to the home page by the (home) group. At the app root this boundary also wrapped every
// account page, so their headers went out (200) before notFound()/redirect() could set a status.

export default function Loading() {
  return <HomeSkeleton />;
}
