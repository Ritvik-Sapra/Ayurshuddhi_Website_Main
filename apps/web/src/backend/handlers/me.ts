import "server-only";
import { getCurrentMember } from "@/backend/services/profile";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * GET /api/me: the signed-in member's own name, email and picture. The member is never named by the
 * client. Signed out (or an unconfirmed session) is a normal answer, 200 `{ user: null }`, not a 401,
 * so every anonymous page view doesn't log a failed request in the browser console.
 */
export async function handleMe(): Promise<Response> {
  const member = await getCurrentMember();
  if (!member) return Response.json({ user: null }, { headers: NO_STORE });
  return Response.json(
    {
      fullName: member.fullName,
      email: member.email,
      avatarUrl: member.avatarUrl,
      profileComplete: member.profileComplete,
      hasConsent: member.hasConsent,
      eligibility: member.eligibility,
    },
    { headers: NO_STORE },
  );
}
