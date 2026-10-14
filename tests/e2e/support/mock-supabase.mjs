// Stand-in for the Supabase Auth API during e2e runs, so the server never reaches a real project.
// Users are encoded in fake access tokens by tests/e2e/support/session.ts; only those are accepted.
import { createServer } from "node:http";
import { fakeAccessToken, idForEmail } from "./ids.mjs";

const PORT = Number(process.env.MOCK_SUPABASE_PORT ?? 54329);

/** The user inside a fake access token, or null. */
function userFromToken(header) {
  const token = (header ?? "").replace(/^Bearer /, "");
  const [, payload] = token.split(".");
  try {
    const claims = JSON.parse(Buffer.from(payload ?? "", "base64url").toString());
    if (claims.e2e !== true || typeof claims.sub !== "string") return null;
    return {
      id: claims.sub,
      aud: "authenticated",
      role: "authenticated",
      email: claims.email,
      user_metadata: claims.user_metadata ?? {},
      app_metadata: {
        provider: claims.provider ?? "email",
        providers: [claims.provider ?? "email"],
      },
      identities: [{ id: claims.sub, provider: claims.provider ?? "email" }],
      created_at: "2026-01-01T00:00:00Z",
    };
  } catch {
    return null;
  }
}

async function readJson(request) {
  let body = "";
  for await (const chunk of request) body += chunk;
  try {
    return JSON.parse(body || "{}");
  } catch {
    return {};
  }
}

const server = createServer(async (request, response) => {
  const send = (status, body) => {
    response.writeHead(status, { "Content-Type": "application/json" });
    response.end(body === undefined ? "" : JSON.stringify(body));
  };
  const url = new URL(request.url ?? "/", `http://localhost:${PORT}`);
  const path = url.pathname;

  if (path === "/health") return send(200, { ok: true });

  if (path === "/auth/v1/user" && (request.method === "GET" || request.method === "PUT")) {
    const user = userFromToken(request.headers.authorization);
    if (!user) return send(401, { code: 401, error_code: "bad_jwt", msg: "invalid JWT" });
    return send(200, user);
  }

  // Email sign-up with confirmation on: no session. Addresses starting "existing" behave like an
  // already-registered account (Supabase returns a user with no identities and creates nothing).
  if (path === "/auth/v1/signup" && request.method === "POST") {
    const body = await readJson(request);
    const email = String(body.email ?? "");
    const existing = email.startsWith("existing");
    return send(200, {
      id: idForEmail(email),
      aud: "authenticated",
      role: "authenticated",
      email,
      user_metadata: body.data ?? {},
      app_metadata: { provider: "email", providers: ["email"] },
      identities: existing ? [] : [{ id: idForEmail(email), provider: "email" }],
      created_at: "2026-01-01T00:00:00Z",
    });
  }

  // OAuth / email-link code exchange. The code names the user: "google:<uuid>:<email>".
  if (path === "/auth/v1/token" && url.searchParams.get("grant_type") === "pkce") {
    const body = await readJson(request);
    const [kind, id, email] = String(body.auth_code ?? "").split(":");
    if (kind !== "google" || !id || !email || !body.code_verifier) {
      return send(400, { code: 400, error_code: "bad_code_verifier", msg: "invalid code" });
    }
    const token = fakeAccessToken({ id, email, fullName: "Google Member", provider: "google" });
    const user = userFromToken(`Bearer ${token}`);
    return send(200, {
      access_token: token,
      token_type: "bearer",
      expires_in: 3600,
      expires_at: Math.floor(Date.now() / 1000) + 3600,
      refresh_token: "e2e-refresh-token",
      user,
    });
  }

  // Password reset email: always "sent".
  if (path === "/auth/v1/recover" && request.method === "POST") return send(200, {});
  if (path === "/auth/v1/logout") return send(204);

  return send(404, { code: 404, error_code: "not_found", msg: "mock: not implemented" });
});

server.listen(PORT, "127.0.0.1", () => console.log(`mock supabase on ${PORT}`));
