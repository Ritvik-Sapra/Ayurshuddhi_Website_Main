import "server-only";
import { signOut } from "@/backend/services/signOut";

const noStore = { "Cache-Control": "no-store" };

/** The web proxy skips /api/ so its session refresh cannot hold up sign-out. */
export async function handleSignOut(request: Request): Promise<Response> {
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return new Response(null, { status: 403, headers: noStore });
  }
  const location = await signOut();
  return new Response(null, { status: 303, headers: { ...noStore, Location: location } });
}
