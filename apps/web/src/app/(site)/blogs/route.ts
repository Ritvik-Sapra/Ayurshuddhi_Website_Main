import { permanentRedirect } from "next/navigation";
import { blogUrl } from "@/shared/publicEnv";

export function GET() {
  permanentRedirect(blogUrl);
}
