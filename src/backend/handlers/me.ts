import "server-only";
import { getCurrentMember } from "@/backend/services/profile";

const NO_STORE = { "Cache-Control": "no-store" };

/** GET /api/me: the signed-in member's own name, email and picture. The member is never named by the client. */
export async function handleMe(): Promise<Response> {
  const member = await getCurrentMember();
  if (!member) return Response.json({ ok: false }, { status: 401, headers: NO_STORE });
  return Response.json(
    {
      fullName: member.fullName,
      email: member.email,
      avatarUrl: member.avatarUrl,
      profileComplete: member.profileComplete,
      hasConsent: member.hasConsent,
    },
    { headers: NO_STORE },
  );
}
