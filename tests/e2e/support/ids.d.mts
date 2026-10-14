export function idForEmail(email: string): string;
export function fakeAccessToken(user: {
  id: string;
  email: string;
  fullName?: string;
  provider?: "email" | "google";
}): string;
