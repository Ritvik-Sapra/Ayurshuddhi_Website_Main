/** What the admin app's authenticator (TOTP) actions answer to the /mfa forms. */
export type MfaEnrollResult =
  | { ok: true; factorId: string; qrCode: string; secret: string }
  | { ok: false; error: "not_allowed" | "already_enrolled" | "failed" };
export type MfaVerifyState = { error: "invalid" | "not_allowed" | "failed" } | null;
