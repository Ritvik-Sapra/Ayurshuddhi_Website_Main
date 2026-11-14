// Stand-in for the Supabase Auth API during e2e runs, so the server never reaches a real project.
// Users are encoded in fake access tokens by tests/e2e/support/session.ts; only those are accepted.
// It also stands in for the Resend API (POST /emails), which the app reaches through RESEND_BASE_URL.
import postgres from "postgres";
import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { createServer as createTcpServer } from "node:net";
import { fakeAccessToken, idForEmail } from "./ids.mjs";

// Fixed loopback database only. Fixture JWTs register on first use; never recreate a revoked row.
const sql = postgres(
  `postgres://postgres:postgres@127.0.0.1:${Number(process.env.TEST_DB_PORT ?? 54330)}/postgres`,
  { max: 2 },
);
const sessionsSeen = new Map();

const PORT = Number(process.env.MOCK_SUPABASE_PORT ?? 54329);

/** Email addresses that reached POST /auth/v1/signup, with the user metadata each one sent. */
const signupsSeen = new Set();
const signupMetadata = new Map();

/** The captcha token (gotrue_meta_security.captcha_token) each auth request carried, by "endpoint:email". */
const captchaTokens = new Map();

/** Every request URL (path and query) this mock received, to prove no password was put in one. */
const urlsSeen = [];
const stalledUserEmails = new Set();

/**
 * Accounts tests registered with GET /__register?email=&password=, by address. Addresses starting
 * "login-ok" always exist with the password "a-strong-password1" (see passwordOf).
 */
const passwords = new Map();
const passwordOf = (email) =>
  passwords.get(email) ?? (email.startsWith("login-ok") ? "a-strong-password1" : null);

/**
 * TOTP factors by user id: what GET /auth/v1/user lists as `factors`. Tests seed them with
 * /__mfa-seed; enrolling and verifying (below) change them like Supabase would. The only code the
 * mock accepts is MFA_CODE.
 */
const mfaFactors = new Map();
const factorsOf = (userId) => mfaFactors.get(userId) ?? [];
const MFA_CODE = "123456";

/** One-time password-reset tokens ("recovery:<uuid>") the mock has put in emails, by token. */
const recoveryTokens = new Map();

/** Emails the app asked Resend to send, and the ones Supabase would send, newest last. */
const emailsSent = [];

/** The API key the app is started with in playwright.config.ts. */
const RESEND_TEST_KEY = "re_test_key";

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
      created_at: claims.created_at ?? "2026-01-01T00:00:00Z",
      factors: factorsOf(claims.sub),
      last_sign_in_at: claims.last_sign_in_at,
      // Every mocked session belongs to a confirmed address unless the token says otherwise.
      email_confirmed_at:
        claims.email_confirmed === false ? null : (claims.created_at ?? "2026-01-01T00:00:00Z"),
    };
  } catch {
    return null;
  }
}

function newFactor(status, friendlyName = "Authenticator app") {
  const now = new Date().toISOString();
  return {
    id: randomUUID(),
    friendly_name: friendlyName,
    factor_type: "totp",
    status,
    created_at: now,
    updated_at: now,
  };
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

/** Supabase's answer when its CAPTCHA protection is on and the token is missing, used or wrong. */
function captchaFailed(send) {
  return send(400, {
    code: 400,
    error_code: "captcha_failed",
    msg: "captcha protection: request disallowed (timeout-or-duplicate)",
  });
}

const server = createServer(async (request, response) => {
  // The browser calls this mock directly for password sign-in (from the app's origin), so it
  // needs CORS, as the real Supabase has.
  const cors = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "*",
    "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  };
  const send = (status, body) => {
    response.writeHead(status, { "Content-Type": "application/json", ...cors });
    response.end(body === undefined ? "" : JSON.stringify(body));
  };
  const url = new URL(request.url ?? "/", `http://localhost:${PORT}`);
  const path = url.pathname;

  if (request.method === "OPTIONS") {
    response.writeHead(204, cors);
    return response.end();
  }
  urlsSeen.push(request.url ?? "");
  if (path === "/health") return send(200, { ok: true });
  // Vercel Web Analytics API (the admin app's Analytics and Overview), by project id: "prj_hang"
  // never answers, "prj_429" and "prj_403" answer with that status, any other project gets numbers.
  if (path.startsWith("/v1/query/web-analytics/visits/")) {
    const projectId = url.searchParams.get("projectId") ?? "";
    if (projectId === "prj_hang") return; // the connection stays open, nothing is sent
    if (projectId === "prj_429") return send(429, { error: { code: "rate_limited" } });
    if (projectId === "prj_403") return send(403, { error: { code: "forbidden" } });
    if (path.endsWith("/count")) {
      return send(200, { data: { pageviews: 120, visitors: 45 }, query: {}, version: 1 });
    }
    const rows = Array.from({ length: 31 }, (_, index) => ({
      timestamp: new Date(Date.UTC(2026, 9, 1 + index)).toISOString(),
      pageviews: 10 + index,
      visitors: 5 + (index % 7),
      requestPath: index % 2 ? "/book" : "/",
      referrerHostname: "google.com",
      deviceType: index % 3 ? "mobile" : "desktop",
    }));
    return send(200, { data: rows, query: {}, version: 1 });
  }
  // Tests ask which request URLs (paths and query strings) reached this mock.
  if (path === "/__urls-seen") return send(200, { urls: urlsSeen });
  if (path === "/__stall-user" && request.method === "POST") {
    const { email } = await readJson(request);
    stalledUserEmails.add(email);
    return send(204);
  }
  // Tests ask whether a sign-up for this address ever reached "Supabase".
  if (path === "/__signup-seen") {
    return send(200, { seen: signupsSeen.has(url.searchParams.get("email") ?? "") });
  }

  // Resend: POST /emails. Recipients starting "failmail" are rejected the way Resend rejects a bad address.
  if (path === "/emails" && request.method === "POST") {
    if (request.headers.authorization !== `Bearer ${RESEND_TEST_KEY}`) {
      return send(401, { name: "invalid_api_key", message: "API key is invalid", statusCode: 401 });
    }
    const body = await readJson(request);
    const to = [body.to].flat().map(String);
    // A stalled provider must be aborted by the app, not hold its DB pool forever.
    if (to.some((address) => address.startsWith("hangmail"))) return;
    if (to.some((address) => address.startsWith("failmail"))) {
      return send(422, {
        name: "validation_error",
        message: "Invalid `to` field",
        statusCode: 422,
      });
    }
    emailsSent.push({
      from: body.from,
      to,
      reply_to: body.reply_to,
      subject: body.subject,
      html: body.html,
      text: body.text,
    });
    return send(200, { id: `email_${emailsSent.length}` });
  }
  // Tests ask which emails were sent to this address.
  if (path === "/__emails-seen") {
    const to = url.searchParams.get("to") ?? "";
    return send(200, { emails: emailsSent.filter((email) => email.to.includes(to)) });
  }

  // Tests ask which captcha token the last auth request of this kind (signup, password, recover,
  // resend) for this address carried: null if none was recorded, "" if the request carried none.
  if (path === "/__captcha-token") {
    const key = `${url.searchParams.get("endpoint")}:${url.searchParams.get("email")}`;
    return send(200, { token: captchaTokens.has(key) ? captchaTokens.get(key) : null });
  }

  // Tests ask what user metadata a sign-up for this address sent.
  if (path === "/__signup-data") {
    return send(200, { data: signupMetadata.get(url.searchParams.get("email") ?? "") ?? null });
  }

  // Tests create an account that can sign in and reset its password.
  if (path === "/__register") {
    passwords.set(url.searchParams.get("email") ?? "", url.searchParams.get("password") ?? "");
    return send(200, { ok: true });
  }

  const bearer = (request.headers.authorization ?? "").replace(/^Bearer /, "");
  const authenticated = userFromToken(request.headers.authorization);
  let claims;
  if (authenticated) {
    claims = JSON.parse(Buffer.from(bearer.split(".")[1], "base64url").toString());
    if (claims.session_id) {
      if (!sessionsSeen.has(claims.session_id)) {
        sessionsSeen.set(
          claims.session_id,
          sql`
          insert into auth.sessions (id, user_id) values (${claims.session_id}, ${authenticated.id})
          on conflict do nothing
        `.execute(),
        );
      }
      await sessionsSeen.get(claims.session_id);
    }
  }

  if (path === "/auth/v1/user" && (request.method === "GET" || request.method === "PUT")) {
    const user = userFromToken(request.headers.authorization);
    if (!user) return send(401, { code: 401, error_code: "bad_jwt", msg: "invalid JWT" });
    if (request.method === "GET" && stalledUserEmails.has(user.email)) return;
    if (request.method === "PUT") {
      // A password change, as Supabase answers it: too weak (addresses' passwords starting "weak"),
      // or the same as the current one; otherwise it is stored and used by the next sign-in.
      const { password } = await readJson(request);
      if (typeof password === "string") {
        if (password.startsWith("weak")) {
          return send(422, { code: 422, error_code: "weak_password", msg: "Password is too weak" });
        }
        if (password === passwordOf(user.email)) {
          return send(422, {
            code: 422,
            error_code: "same_password",
            msg: "New password should be different from the old password.",
          });
        }
        passwords.set(user.email, password);
      }
    }
    return send(200, user);
  }

  // Email sign-up with confirmation on: no session. Addresses starting "existing" behave like an
  // already-registered account (Supabase returns a user with no identities and creates nothing).
  if (path === "/auth/v1/signup" && request.method === "POST") {
    // Confirmation emails link to /auth/confirm through the Supabase template, so sign-up must not
    // ask for a redirect URL.
    if (url.searchParams.has("redirect_to")) {
      return send(400, {
        code: 400,
        error_code: "validation_failed",
        msg: "unexpected redirect_to",
      });
    }
    const body = await readJson(request);
    const email = String(body.email ?? "");
    captchaTokens.set(`signup:${email}`, body.gotrue_meta_security?.captcha_token ?? "");
    // Like Supabase with CAPTCHA protection on, addresses starting "captcha-bad" are refused.
    if (email.startsWith("captcha-bad")) return captchaFailed(send);
    signupsSeen.add(email);
    signupMetadata.set(email, body.data ?? {});
    if (email.startsWith("weak")) {
      return send(422, { code: 422, error_code: "weak_password", msg: "Password is too weak" });
    }
    if (email.startsWith("ratelimited")) {
      return send(429, {
        code: 429,
        error_code: "over_email_send_rate_limit",
        msg: "email rate limit exceeded",
      });
    }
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

  // Password sign-in. Only addresses starting "login-ok" succeed; every other address, and a wrong
  // password, gets the same answer, as Supabase gives (it never says which one was wrong).
  if (path === "/auth/v1/token" && url.searchParams.get("grant_type") === "password") {
    const body = await readJson(request);
    const email = String(body.email ?? "");
    captchaTokens.set(`password:${email}`, body.gotrue_meta_security?.captcha_token ?? "");
    if (email.startsWith("captcha-bad")) return captchaFailed(send);
    if (passwordOf(email) === null || body.password !== passwordOf(email)) {
      return send(400, {
        code: 400,
        error_code: "invalid_credentials",
        msg: "Invalid login credentials",
      });
    }
    const id = idForEmail(email);
    const token = fakeAccessToken({ id, email, fullName: "Login Member" });
    return send(200, {
      access_token: token,
      token_type: "bearer",
      expires_in: 3600,
      expires_at: Math.floor(Date.now() / 1000) + 3600,
      refresh_token: "e2e-refresh-token",
      user: userFromToken(`Bearer ${token}`),
    });
  }

  // OAuth / email-link code exchange. The code names the user: "google:<uuid>:<email>". Like
  // Supabase, a first sign-in has created_at and last_sign_in_at moments apart; add ":returning"
  // for an account that has existed for months.
  if (path === "/auth/v1/token" && url.searchParams.get("grant_type") === "pkce") {
    const body = await readJson(request);
    const [kind, id, email, age] = String(body.auth_code ?? "").split(":");
    if (kind !== "google" || !id || !email || !body.code_verifier) {
      return send(400, { code: 400, error_code: "bad_code_verifier", msg: "invalid code" });
    }
    const now = new Date().toISOString();
    const token = fakeAccessToken({
      id,
      email,
      fullName: "Google Member",
      provider: "google",
      createdAt: age === "returning" ? "2026-01-01T00:00:00Z" : now,
      lastSignInAt: now,
    });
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

  // Email link verification. A token_hash "valid:<uuid>:<email>" signs that user in; anything
  // else is an expired or already-used link.
  if (path === "/auth/v1/verify" && request.method === "POST") {
    const body = await readJson(request);
    // A reset link from /auth/v1/recover: works once, and only as type "recovery".
    const reset = recoveryTokens.get(String(body.token_hash ?? ""));
    if (reset) {
      if (reset.used || body.type !== "recovery") {
        return send(403, {
          code: 403,
          error_code: "otp_expired",
          msg: "Email link is invalid or has expired",
        });
      }
      reset.used = true;
      const token = fakeAccessToken({ id: idForEmail(reset.email), email: reset.email });
      return send(200, {
        access_token: token,
        token_type: "bearer",
        expires_in: 3600,
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        refresh_token: "e2e-refresh-token",
        user: userFromToken(`Bearer ${token}`),
      });
    }
    const [kind, id, email] = String(body.token_hash ?? "").split(":");
    const types = ["email", "signup", "recovery", "invite", "magiclink", "email_change"];
    if (kind !== "valid" || !id || !email || !types.includes(body.type)) {
      return send(403, {
        code: 403,
        error_code: "otp_expired",
        msg: "Email link is invalid or has expired",
      });
    }
    // Like Supabase, the confirmed user carries the metadata its sign-up sent (if it signed up here).
    const token = fakeAccessToken({
      id,
      email,
      fullName: "Confirmed Member",
      userMetadata: signupMetadata.get(email),
    });
    return send(200, {
      access_token: token,
      token_type: "bearer",
      expires_in: 3600,
      expires_at: Math.floor(Date.now() / 1000) + 3600,
      refresh_token: "e2e-refresh-token",
      user: userFromToken(`Bearer ${token}`),
    });
  }

  // Resend the sign-up confirmation email. Only type "signup" is valid; addresses starting
  // "limited" hit Supabase's email rate limit.
  if (path === "/auth/v1/resend" && request.method === "POST") {
    const body = await readJson(request);
    captchaTokens.set(`resend:${body.email ?? ""}`, body.gotrue_meta_security?.captcha_token ?? "");
    if (String(body.email ?? "").startsWith("captcha-bad")) return captchaFailed(send);
    if (body.type !== "signup") {
      return send(400, { code: 400, error_code: "validation_failed", msg: "unexpected type" });
    }
    if (String(body.email ?? "").startsWith("limited")) {
      return send(429, {
        code: 429,
        error_code: "over_email_send_rate_limit",
        msg: "email rate limit exceeded",
      });
    }
    return send(200, {});
  }

  // Password reset email. Like Supabase, the answer is the same for every address: a registered
  // one gets an email whose link is /auth/confirm?token_hash=…&type=recovery on the app's origin
  // (the one in redirect_to); an unknown one gets nothing. Addresses starting "limited" hit
  // Supabase's per-address email limit.
  if (path === "/auth/v1/recover" && request.method === "POST") {
    const body = await readJson(request);
    const email = String(body.email ?? "");
    captchaTokens.set(`recover:${email}`, body.gotrue_meta_security?.captcha_token ?? "");
    if (email.startsWith("captcha-bad")) return captchaFailed(send);
    if (email.startsWith("limited")) {
      return send(429, {
        code: 429,
        error_code: "over_email_send_rate_limit",
        msg: "email rate limit exceeded",
      });
    }
    if (passwordOf(email) !== null) {
      const token = `recovery:${randomUUID()}`;
      recoveryTokens.set(token, { email, used: false });
      const origin = new URL(url.searchParams.get("redirect_to") ?? "http://localhost:3100").origin;
      const link = `${origin}/auth/confirm?token_hash=${encodeURIComponent(token)}&type=recovery`;
      emailsSent.push({
        from: "Supabase Auth <noreply@mail.app.supabase.io>",
        to: [email],
        subject: "Reset your password",
        html: `<a href="${link}">Reset your password</a>`,
        text: `Reset your password: ${link}`,
      });
    }
    return send(200, {});
  }
  // Tests put a TOTP factor on a user, and read the factors back.
  if (path === "/__mfa-seed") {
    const userId = url.searchParams.get("user") ?? "";
    const factor = newFactor(
      url.searchParams.get("status") === "unverified" ? "unverified" : "verified",
    );
    mfaFactors.set(userId, [...factorsOf(userId), factor]);
    return send(200, factor);
  }
  if (path === "/__mfa-factors")
    return send(200, { factors: factorsOf(url.searchParams.get("user") ?? "") });

  // MFA (TOTP): enroll, challenge, verify, unenroll. The caller is the user in the bearer token.
  if (path === "/auth/v1/factors" && request.method === "POST") {
    const user = userFromToken(request.headers.authorization);
    if (!user) return send(401, { code: 401, error_code: "bad_jwt", msg: "invalid JWT" });
    const body = await readJson(request);
    if (factorsOf(user.id).some((f) => f.friendly_name === body.friendly_name)) {
      return send(422, {
        code: 422,
        error_code: "mfa_factor_name_conflict",
        msg: "A factor with that name exists",
      });
    }
    const factor = newFactor("unverified", body.friendly_name);
    mfaFactors.set(user.id, [...factorsOf(user.id), factor]);
    return send(200, {
      id: factor.id,
      type: "totp",
      friendly_name: factor.friendly_name,
      totp: {
        qr_code:
          "data:image/svg+xml;utf-8,<svg xmlns='http://www.w3.org/2000/svg' width='192' height='192'><rect width='192' height='192' fill='white'/></svg>",
        secret: "E2ESECRETE2ESECRET",
        uri: "otpauth://totp/e2e?secret=E2ESECRETE2ESECRET",
      },
    });
  }
  const factorRoute = /^\/auth\/v1\/factors\/([^/]+)(?:\/(challenge|verify))?$/.exec(path);
  if (factorRoute) {
    const user = userFromToken(request.headers.authorization);
    if (!user) return send(401, { code: 401, error_code: "bad_jwt", msg: "invalid JWT" });
    const [, factorId, action] = factorRoute;
    const factor = factorsOf(user.id).find((f) => f.id === factorId);
    if (!factor)
      return send(404, { code: 404, error_code: "mfa_factor_not_found", msg: "Factor not found" });
    if (request.method === "DELETE") {
      mfaFactors.set(
        user.id,
        factorsOf(user.id).filter((f) => f.id !== factorId),
      );
      return send(200, { id: factorId });
    }
    if (action === "challenge") {
      return send(200, {
        id: `challenge-${factorId}`,
        type: "totp",
        expires_at: Math.floor(Date.now() / 1000) + 300,
      });
    }
    if (action === "verify") {
      const body = await readJson(request);
      if (body.code !== MFA_CODE) {
        return send(400, {
          code: 400,
          error_code: "mfa_verification_failed",
          msg: "Invalid TOTP code entered",
        });
      }
      factor.status = "verified";
      const token = fakeAccessToken({
        id: user.id,
        email: user.email,
        fullName: user.user_metadata?.full_name,
        aal: "aal2",
        sessionId: claims.session_id,
      });
      return send(200, {
        access_token: token,
        token_type: "bearer",
        expires_in: 3600,
        refresh_token: "e2e-refresh-token",
        user: userFromToken(`Bearer ${token}`),
      });
    }
  }

  if (path === "/auth/v1/logout") {
    if (!authenticated) return send(401, { msg: "invalid JWT" });
    const scope = url.searchParams.get("scope") ?? "global";
    if (authenticated.email?.startsWith("logout-stall-global-")) {
      if (scope === "global") {
        setTimeout(async () => {
          await sql`delete from auth.sessions where user_id = ${authenticated.id}`;
          send(204);
        }, 10_000);
      }
      return;
    }
    if (authenticated.email?.startsWith("logout-stall-local-")) {
      if (scope === "global") return send(503, { msg: "logout unavailable" });
      if (scope === "local") return;
    }
    if (authenticated.email?.startsWith("logout-server-fail-"))
      return send(503, { msg: "logout unavailable" });
    if (authenticated.email?.startsWith("logout-network-fail-")) {
      request.socket.destroy();
      return;
    }
    if (scope === "global")
      await sql`delete from auth.sessions where user_id = ${authenticated.id}`;
    else if (scope === "local")
      await sql`delete from auth.sessions where id = ${claims.session_id}`;
    else if (scope === "others")
      await sql`delete from auth.sessions where user_id = ${authenticated.id} and id <> ${claims.session_id}`;
    return send(204);
  }

  return send(404, { code: 404, error_code: "not_found", msg: "mock: not implemented" });
});

server.listen(PORT, "127.0.0.1", () => console.log(`mock supabase on ${PORT}`));

// A database that accepts the connection and then says nothing, like a stalled pooler: what a
// query against it does is the test (the admin app must give up, not wait).
createTcpServer((socket) => {
  socket.on("data", () => {});
  socket.on("error", () => {});
}).listen(Number(process.env.BLACKHOLE_DB_PORT ?? 54331), "127.0.0.1");
