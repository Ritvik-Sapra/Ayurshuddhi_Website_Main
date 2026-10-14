// Stand-in for the Supabase Auth API during e2e runs, so the server never reaches a real project.
// Only GET /auth/v1/user is meaningful: it accepts the test access token and rejects anything else.
import { createServer } from "node:http";

const PORT = Number(process.env.MOCK_SUPABASE_PORT ?? 54329);
const TEST_USER_ID = "00000000-0000-4000-8000-000000000001";

const user = {
  id: TEST_USER_ID,
  aud: "authenticated",
  role: "authenticated",
  email: "member@example.com",
  user_metadata: { full_name: "Test Member" },
  app_metadata: { provider: "email", providers: ["email"] },
  created_at: "2026-01-01T00:00:00Z",
};

const server = createServer((request, response) => {
  const send = (status, body) => {
    response.writeHead(status, { "Content-Type": "application/json" });
    response.end(body === undefined ? "" : JSON.stringify(body));
  };
  const url = new URL(request.url ?? "/", `http://localhost:${PORT}`);
  if (url.pathname === "/health") return send(200, { ok: true });
  if (request.method === "GET" && url.pathname === "/auth/v1/user") {
    const token = (request.headers.authorization ?? "").replace(/^Bearer /, "");
    const [, payload] = token.split(".");
    try {
      const claims = JSON.parse(Buffer.from(payload ?? "", "base64url").toString());
      if (claims.sub === user.id && claims.e2e === true) return send(200, user);
    } catch {
      // fall through to 401
    }
    return send(401, { code: 401, error_code: "bad_jwt", msg: "invalid JWT" });
  }
  if (url.pathname === "/auth/v1/logout") return send(204);
  return send(404, { code: 404, error_code: "not_found", msg: "mock: not implemented" });
});

server.listen(PORT, "127.0.0.1", () => console.log(`mock supabase on ${PORT}`));
