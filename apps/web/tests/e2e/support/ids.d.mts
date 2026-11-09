export function idForEmail(email: string): string;
export function fakeAccessToken(user: {
  id: string;
  email: string;
  fullName?: string;
  provider?: "email" | "google";
  /** False for an account whose email address is not confirmed yet. */
  emailConfirmed?: boolean;
  /** Authenticator assurance level the token carries (the admin app needs aal2). */
  sessionId?: string;
  aal?: "aal1" | "aal2";
}): string;
