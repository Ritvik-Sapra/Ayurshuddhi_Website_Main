import { createHash, randomUUID } from "node:crypto";

/** A stable uuid for an email address, so tests can find the account a mocked sign-up created. */
export function idForEmail(email) {
  const hex = createHash("sha256").update(email).digest("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

/** A fake access token the mock accepts (not signed: only the e2e mock reads it). */
export function fakeAccessToken({
  id,
  email,
  fullName,
  provider = "email",
  createdAt,
  lastSignInAt,
  userMetadata,
  emailConfirmed = true,
  aal,
  expired = false,
  sessionId = randomUUID(),
}) {
  const b64 = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
  return [
    b64({ alg: "HS256", typ: "JWT" }),
    b64({
      sub: id,
      session_id: sessionId,
      email,
      user_metadata: userMetadata ?? (fullName ? { full_name: fullName } : {}),
      provider,
      created_at: createdAt,
      last_sign_in_at: lastSignInAt,
      email_confirmed: emailConfirmed,
      // Authenticator assurance level, as a real token carries it once a TOTP code was entered.
      ...(aal
        ? { aal, amr: [{ method: aal === "aal2" ? "totp" : "password", timestamp: 0 }] }
        : {}),
      exp: Math.floor(Date.now() / 1000) + (expired ? -3600 : 3600),
      aud: "authenticated",
      e2e: true,
    }),
    "e2esignature",
  ].join(".");
}
