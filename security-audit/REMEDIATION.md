# AyurShuddhi security remediation

The baseline was `4c0784c`. The investigation used the current source, `FILE_STRUCTURE.txt`, and fresh tests against the production-mode web and staff builds on localhost:3000 and localhost:3001. All accounts, CAPTCHA responses, email deliveries, and bookings were synthetic. A disposable Postgres cluster and the repository's provider mocks supplied the fixture state. The isolated copy excluded environment files, and the macOS sandbox denied non-loopback network connections and reads of local environment files.

The table points to the corrected boundaries. Regression test names include their finding ID unless a pre-existing integration test covers the behavior.

| ID | Root cause and location | Fix | Regression |
|---|---|---|---|
| AUTH-01 | `apps/web/src/backend/handlers/authConfirm.ts:40` and `:57`. A GET verified the OTP and immediately wrote the resulting session, even if a different member was signed in. | GET only shows a confirmation. POST requires the same origin and stages provider cookies until the verified account matches the signed-in account, if any. Responses are private and do not send a referrer. | `security-remediation.spec.ts`, “opening or posting another member's link cannot replace the current session”. |
| AUTH-02 | `apps/web/src/backend/actions/password.ts:90` and `apps/web/src/backend/services/recoveryGrant.ts:55`. A normal authenticated session qualified for a password update. An OAuth callback could also redirect to the reset page without proving recovery. | A verified recovery OTP issues a private ten-minute, account-bound proof. The app stores only its hash, locks the row during the password update, and consumes the proof on success. Both the page and the action enforce the grant. OAuth never issues one. | `security-remediation.spec.ts`, “an ordinary session cannot change a password via the page or action”. `password.spec.ts`, “a reset link, a new password, then sign-in with it (and not the old one)” also checks replay of the old recovery cookie. |
| AUTH-03 | `apps/web/src/backend/env.ts:46`, `apps/admin/src/backend/env.ts:91`, and each app's Supabase server/proxy client. The cookies used default flags and the web OAuth starter relied on browser-readable storage. | Web OAuth starts in a Server Action with a server-owned PKCE verifier. Both clients in each app apply HttpOnly, SameSite=Lax and production Secure flags. | `security-remediation.spec.ts`, “email confirmation issues a Secure HttpOnly session”. `auth.spec.ts`, “Continue with Google starts the OAuth redirect to our callback”. |
| AUTHZ-01 | `apps/web/src/backend/services/profile.ts:80`. Web handlers trusted a confirmed Auth session without checking the soft-delete marker. | Require a verified, confirmed, active member across profile, consent, recovery and booking. Profile writes, consent writes and booking commit checks also reject a deleted row. | `security-remediation.spec.ts`, “a soft-deleted member cannot read or change the profile”. |
| AUTHZ-02 | `apps/admin/src/backend/actions/mfa.ts:60`. Enrollment completion verified that a pending factor belonged to the caller, but missed the existing-authenticator check used by enrollment initiation. | Recheck the provider's factor list on completion and refuse the pending factor if a verified authenticator exists. | `admin-mfa.spec.ts`, “an existing authenticator blocks confirmation of a pending factor”. |
| API-01 | `apps/web/src/backend/handlers/jsonBody.ts:6`. The booking and contact handlers parsed JSON regardless of media type. | Require `application/json`, allowing parameters. Return 415 before decoding a different type. | `security-remediation.spec.ts`, “reject incorrect media types and oversized bodies” on each POST. |
| API-02 | `apps/web/src/backend/handlers/jsonBody.ts:14` and `:26`. Both handlers buffered unbounded bodies before checking field limits, including ignored fields. | Enforce a 16 KiB byte limit even without Content-Length. Abort oversized streams and return 413. Malformed UTF-8 or JSON still receives 400. | The same two `security-remediation.spec.ts` tests cover declared and streamed bodies. `audit-int-errors.spec.ts` covers malformed inputs and response leakage. |
| API-03 | `apps/web/src/backend/handlers/availability.ts:27`. Selecting the first value with `get()` tolerated duplicate and unused query keys. | Require each expected key exactly once before invoking the database. | `security-remediation.spec.ts`, “reject ambiguous queries and do not expose unlinked slots”. |
| API-04 | `docs/sql/booking-availability.sql:9`. The slot function treated service duration and the practitioner schedule independently. | Join the active practitioner, active service, and the offering relation in the slot function. Both availability endpoints use it. The fixture loads this same SQL. | The same availability test compares matched and unmatched pairs on both endpoints. |
| API-05 | `apps/web/src/backend/handlers/contact.ts:44` and `:51`. The request charged an IP and client-supplied email key before checking membership and consent. Unrelated callers could exhaust the shared email allowance. | Apply the contact quota only after verifying eligibility, keyed by the server-verified member ID. Changing the reply address or IP cannot reset the allowance. | `rate-limit.spec.ts`, “anonymous and unrelated requests cannot spend a member's contact quota”. The seeded six-role contact test remains a separate control. |
| BOOK-01 | `apps/web/src/backend/handlers/book.ts:71`. The replay comparison checked the member and start time but ignored the service and notes. | Compare both persisted fields in the shared replay path, including unique-key races. Exact retries still return the existing confirmation. | `security-remediation.spec.ts`, “replay accepts the original inputs and rejects changed notes or service”. |
| BOOK-02 | `apps/web/src/backend/services/bookableServices.ts:47`. The active-service filter did not check consultation type, while the insert always used in-person. | Only offer services that support in-person consultations in both the service lookup and authoritative slot function. | `security-remediation.spec.ts`, “video-only services are not offered or accepted for in-person booking”. |
| BOOK-03 | `apps/web/src/backend/handlers/book.ts:245`. The slot check happened before the request entered the booking transaction and waited on its account lock. | Recheck the catalog and slot while holding calendar read locks through insertion. The database exclusion constraint still arbitrates simultaneous reservations. | `security-remediation.spec.ts`, “a closure committed while booking waits prevents the insert”. The existing `book-api.spec.ts` race check covers two members. |
| BOOK-04 | `docs/sql/booking-availability.sql:43` and `apps/web/src/backend/handlers/book.ts:251`. Expired legacy payment holds still hid slots and the exclusion constraint still blocked inserts. | Ignore expired holds in availability and upcoming counts. Cancel an overlapping expired pending hold in the booking transaction before reserving the slot. | `security-remediation.spec.ts`, “an expired payment hold is released and its slot can be booked”. |
| ABUSE-01 | `apps/web/src/backend/services/spam.ts:13` and `apps/admin/src/backend/services/turnstile.ts:12`. Both application-owned Siteverify paths trusted `success` alone. | Require an exact match for the configured canonical hostname and the action emitted by that app's widget. Staff and public forms use different actions. | `spam.unit.ts` and `security-remediation.spec.ts` supply otherwise successful wrong-host and wrong-action responses. `admin-login.spec.ts` tests both responses through the staff sign-in action. |
| ABUSE-04 | `apps/web/src/backend/services/welcomeEmail.ts:23`. Concurrent callbacks could both see no sent row before reaching the provider. | Serialize the sent check, send, and record by member and template using a transaction advisory lock. Give Resend a stable idempotency key for retries after an uncertain send. | `security-remediation.spec.ts`, “overlapping email confirmations send and record one welcome”. |
| SC-01 | `apps/web/src/backend/env.ts:20`, `apps/admin/src/backend/env.ts:13`, and `packages/shared/src/schemas/supabasePublicKey.ts:4`. A nonempty public key setting accepted secret keys and service-role JWTs. | Classify the key format before either app starts. Accept publishable keys or legacy JWTs declaring `anon`. Remove Supabase configuration from the web browser module now that OAuth starts on the server. | `security-remediation.spec.ts`, “accepts publishable and legacy anon keys and rejects privileged formats”. The standalone baseline accepted both synthetic privileged formats. |

## Release prerequisites

- Apply `docs/sql/password-recovery-grants.sql` and `docs/sql/booking-availability.sql` before releasing the web app. Apply through the normal Supabase SQL process. The latter function runs with caller privileges, so confirm the app's direct DB role can read the relevant tables. Confirm the same role has the recovery-table and calendar-lock privileges it needs.
- Set the Supabase recovery template to the OTP link documented in `docs/auth-recovery.md`. Verify the configured site and staff hostnames match their Turnstile widget allowlists. Applications with `SUPABASE_CAPTCHA=1` delegate the single-use Auth CAPTCHA to hosted Supabase. The hosted verification settings and hosted MFA behavior were outside this run.
- The calendar lock permits concurrent bookings and pauses calendar edits until the short reservation transaction commits. If another workflow writes payments, make sure its transition rejects a cancelled hold.

## Fresh baseline evidence

`baseline-regressions.log` contains fifteen expected failures from the original app and the original slot SQL, exercised with the synthetic providers. The baseline adapters use the original GET method for email confirmation so they exercise the old behavior. The checks observed a session switch, the reset page reachable with an ordinary session, unsafe cookie flags, a readable soft-deleted profile, stale-factor completion, permissive request media types and sizes, ambiguous availability parameters and unlinked slots, and a contact quota collision. The original booking code returned an old receipt for edited inputs, took an in-person booking for a video-only service, returned 201 after a closure committed, and returned 409 for an expired hold. The original CAPTCHA check reached authorization with incorrect provider metadata. Two concurrent confirmation callbacks generated two mock deliveries and two sent rows. A separate synthetic-key check exercised the original public configuration with both privileged key formats and observed both accepted.

Some precise baseline locations for cross-checking are `authConfirm.ts:74` (OTP mutation), `actions/password.ts:100` (password update), `handlers/contact.ts:49` (quota charged ahead of the session check), `handlers/book.ts:68` and `:207` (partial replay match and stale slot read), `services/spam.ts:23` and the admin `services/turnstile.ts:22` (success-only verification), and `services/welcomeEmail.ts:30` (check outside any lock). These line numbers are from `4c0784c`.

## Final verification

The source, SQL, and regression tests are in local commit `4b25dd0`. The working tree was clean after committing. The audit folder is ignored and remains on disk.

| Check | Result | Local evidence |
|---|---|---|
| Full Playwright suite against localhost:3000 and localhost:3001 | 880 passed on the first attempt, 3 accessibility checks passed on the configured retry, 260 configured skips, 0 final failures | `full-green.log` |
| Seeded security integration and stored-render audit | 88 passed | `seeded-green.log` |
| Existing security unit suite | 156 passed | `unit-final.log` |
| Typecheck and lint | Passed across all eight and three tasks respectively | `typecheck-final.log`, `lint-final.log` |
| Legal check | Passed | `legal.log` |
| Web and staff production builds | Both passed in Playwright startup using fixture configuration | `full-green.log`, `seeded-green.log` |
| Root build | The sandbox blocked Sanity Studio's remote module-version lookup. Turbo then stopped the other build tasks. | `build.log` |

For a local rerun with the existing dependencies and browser installed, run `python3 security-audit/run.py stage` from the root, then run the script with `e2e --workers=5 --retries=1`, `audit`, or `unit`. Run the server suites sequentially so they each start a fresh database. Production settings, actual provider behavior, and the deployment SQL apply remain unverified.

## Phase 2 remaining authentication findings — 2026-11-09

Implemented and committed locally (not pushed): `20ff13b` (logout revocation) and `bce4f2c` (staff login throttling). The regression tests are tracked normally. `security-audit/` was already ignored and remains on disk; prior reports and run logs were retained.

### Finding 1: session not revoked on logout

**Root cause and reproduction.** Both original logout handlers already invoked the real Supabase client **on the server**: `apps/web/src/backend/actions/auth.ts:87` and `apps/admin/src/backend/actions/auth.ts:89` (current locations). This was not client-only cookie clearing. However, the original fixture's `/auth/v1/logout` returned 204 without changing anything, and its `/auth/v1/user` accepted the saved fixture JWT. The application gates verified identity but did not independently check whether the JWT's session still existed. `logout-throttle-before.log` reproduces web `/api/me` identifying the user after browser logout; `admin-logout-before.log` reproduces the saved staff cookie returning 200 from `/bookings` after browser logout. Both used the production builds on localhost:3000 and localhost:3001 with the throwaway test database and mocks.

Supabase documents that access JWTs can remain valid after sign-out and recommends matching the verified `session_id` to `auth.sessions` when immediate revocation is required: https://supabase.com/docs/guides/auth/sessions and https://supabase.com/docs/reference/javascript/auth-signout. No hosted Auth service was contacted to test its particular `getUser()` behavior; the mock observation alone is not evidence of hosted behavior.

**Fix.** `packages/db/src/authSession.ts:6` checks verified claims against `auth.sessions`, binding both session ID and user ID. Missing, malformed, mismatched, or removed sessions cannot authorize a request. Database errors fail closed. `apps/web/src/backend/services/profile.ts:81` applies the check in the common member gate used by profile, consent, recovery, booking, contact, and `/api/me`. `apps/admin/src/backend/auth/requireAdmin.ts:109` and `:141` apply it to both action and page authorization, including staff writes and MFA gates. Logout remains global in both apps (`apps/web/src/backend/actions/auth.ts:90`, `apps/admin/src/backend/actions/auth.ts:91`), and provider errors are no longer silently treated as successful logout. No `getSession()` authorization or custom revocation table was introduced.

**Fixture correction.** `apps/web/tests/e2e/support/test-db.mjs:46` creates the local stand-in for the existing Supabase session table. `apps/web/tests/e2e/support/ids.mjs:21` gives fixture tokens session IDs. `apps/web/tests/e2e/support/mock-supabase.mjs:212` registers fixture sessions on first use without recreating revoked rows; `:540` implements global/local/others session removal. MFA retains the same session ID. The mock deliberately still accepts an unexpired JWT at `/auth/v1/user` after logout, so passing app regressions requires the source authorization check, not merely a stricter mock.

**Tracked regressions.**

- `apps/web/tests/e2e/session-revocation.spec.ts:5`: **a logged-out session cannot authenticate further requests** — verifies authenticated control, browser logout, provider still accepting the old JWT, app rejecting its cookie, and a fresh session succeeding.
- `apps/web/tests/e2e/admin-session-revocation.spec.ts:6`: **a logged-out staff session cannot authenticate further requests** — verifies staff replay rejection, global revocation of another session of the same user in web, and fresh staff sign-in succeeding.
- `apps/web/tests/audit-unit/authSession.unit.ts:5`: **session checks refuse missing, malformed and mismatched verified claims**.
- `apps/web/tests/audit-unit/authSession.unit.ts:22`: **session checks fail closed when the session store is unavailable**.

### Finding 2: no brute-force throttling on staff login

**Root cause and reproduction.** The staff password action went directly from CAPTCHA verification to Supabase password authentication. It did not call the patient limiter. `logout-throttle-before.log` reproduces repeated staff password failures without a throttle response. The original Phase 2 evidence also showed 24 invalid attempts followed immediately by successful valid credentials. Patient login already used atomic Postgres counters, with separate IP and normalized-email keys and 20 attempts per fixed 10-minute window.

**Fix.** `apps/admin/src/backend/actions/auth.ts:48` now uses that same counter implementation with a separate `staff-signin` scope and a stricter **10 attempts per fixed 10-minute window**, independently keyed by IP and trimmed, lowercased email. Attempt 11 is rejected even with the correct password; blocked requests continue to count until the window ends. Only the same trusted IP header sources used by web are accepted; caller-controlled `x-forwarded-for` does not choose a key. CAPTCHA remains first. An unavailable database refuses authentication before trying credentials. `packages/db/src/rateLimit.ts:26` is the original atomic, hashed-key limiter moved into the shared server package; `apps/web/src/backend/services/rateLimit.ts:6` preserves the existing patient-facing function and policy. `apps/admin/src/frontend/content/login.ts:12` and `apps/admin/src/frontend/components/forms/LoginForm.tsx:14` expose the limited/unavailable states. The DB package declares the already-installed Node types used by its moved hashing code; no new runtime dependency was added.

**Tracked regressions.**

- `apps/web/tests/e2e/admin-login.spec.ts:75`: **staff login throttles after repeated invalid attempts** — attempt 11 is refused despite a new IP, differently cased account, and correct password.
- `apps/web/tests/e2e/admin-login.spec.ts:94`: **staff login throttles password spraying by IP and ignores spoofed forwarding** — rotating accounts and a forged forwarding header cannot escape the IP bucket; an independent IP/account remains usable.
- `apps/web/tests/e2e/admin-login.spec.ts:123`: **staff login fails closed when its rate counter is unavailable**.
- Existing `apps/web/tests/audit-unit/rateLimit.unit.ts:9`: **checkRateLimit fails closed when the database cannot be reached** exercises the shared implementation through the unchanged web entry point.

### Verification and remaining limits

All server/browser runs used the existing isolated staging launcher and loopback-only sandbox. Application endpoints were localhost:3000 and localhost:3001, with additional local variants for existing failure/MFA specs. The test DB was on 54330 and mock provider on 54329. Local mocks intercepted Turnstile, Resend, fonts, and Vercel metrics. No real `.env.local` values were read or printed, no live service was tested, and no drizzle-kit command or production schema change was run.

| Check | Result | Evidence |
|---|---|---|
| Initial minimal regressions after source fixes | 3 passed | `logout-throttle-after.log` |
| Existing auth/admin specs plus related auth regressions (desktop/mobile/admin) | 484 passed; one added test initially failed because it resubmitted cleared form fields | `auth-admin-final.log` |
| Staff-login spec after correcting that test's resubmission | All 9 passed, covering the only outstanding case above | `staff-login-final.log` |
| Session and limiter unit checks | 3 passed | `auth-controls-unit-final.log` |
| Forced root typecheck | All 8 tasks passed | `auth-controls-typecheck-verified.log` |
| Forced root lint | All 3 tasks passed | `auth-controls-lint-final.log` |
| Legal check | Passed | `auth-controls-legal.log` |
| Forced web/admin production builds | Both passed | `auth-controls-build-apps.log` |
| Forced full workspace build | Sanity Studio's remote version lookup blocked by the loopback sandbox; Turbo cancelled the sibling builds. Separate web/admin builds above passed. | `auth-controls-build.log` |

Only the **Authentication** and **Abuse-controls** Phase 2 modules were rerun, with the minimal action discovery those modules require. The ignored runner now accepts `python3 security-audit/phase2/run.py --auth-abuse`; `--reuse-build` uses the already staged builds. Each focused run writes a new evidence directory instead of deleting or overwriting the original Phase 2 logs. No assertions were removed or weakened.

Final evidence: `phase2-auth-abuse-final.log` and `phase2/auth-abuse-20261109-161349/{requests,assertions,discovery}.jsonl`. The logout-replay assertion and both staff-throttle assertions are **passing**. The throttle appeared on the 10th invalid attempt because this DAST account had already spent one attempt on its successful control. The subsequent correct-password attempt was refused without issuing a cookie.

The complete raw module result is **not fully green**: Authentication has 28 passes / 2 failures, Abuse-controls has 22 passes / 1 failure, and prerequisite discovery has 41 passes / 4 failures (91 passes / 7 failures total, no gaps). All six header failures demand HSTS on localhost HTTP; the remaining failure expects another reset address on the exhausted IP to bypass the existing deliberate per-IP reset limit. These are unchanged, out-of-scope expectations previously recorded in the Phase 2 report. The runner correctly exits 1 for them. Neither production headers nor password-reset policy was changed to hide those results.

Deployment prerequisite: both app database roles must be able to SELECT `id` and `user_id` from Supabase's existing `auth.sessions` table. No new application table or migration is needed. Hosted permissions and actual provider behavior remain untested by request; a missing table/permission fails closed and would block authenticated access. The check adds an indexed session lookup to authenticated requests. The full DAST suite was intentionally not rerun, and nothing was pushed or deployed.


## PR #66 sign-out review follow-up — 2026-11-10

Baseline: branch `fix/security-hardening`, head `3503261`; fixes are in the working tree. All application tests used the local test database and provider mocks.

### Finding 1: sign-out waits indefinitely

- **Root cause:** The global and fallback Auth calls in `apps/web/src/backend/actions/auth.ts:91` and `apps/admin/src/backend/actions/auth.ts:91` had no deadline. The web action also waited without a limit for recovery-grant cleanup. A stalled call prevented the cookie-deletion response from reaching the browser.
- **Fix:** `packages/shared/src/deadline.ts:2` bounds each wait without cancelling the underlying operation. Both actions use two-second limits for global and local sign-out; the web action also bounds recovery-grant cleanup. On fallback they block late cookie writes and use Supabase's cookie helper to clear the configured session cookie and its chunks, preserving cookies belonging to other projects. A delayed global revocation can still finish; the existing `auth.sessions` check remains in place. Other sessions may remain active if remote revocation fails, as the user-facing warning says.
- **Regression tests:** `apps/web/tests/e2e/session-revocation.spec.ts:64` and `apps/web/tests/e2e/admin-session-revocation.spec.ts:46`, “a stalled global/local [staff] sign-out still deletes the session cookie within the deadline.” These cover both stalled calls, chunked cookies, unrelated cookies, and delayed global revocation.

### Finding 2: false sign-out confirmation

- **Root cause:** `apps/web/src/app/(account)/login/page.tsx:24` trusted the `signout=local` query parameter and showed a signed-out confirmation even when the session cookie remained.
- **Fix:** The page shows the confirmation only when the configured Supabase session cookie and its chunks are absent. This is conservative: an invalid or expired cookie can suppress the notice, but cannot make it falsely claim the browser is signed out.
- **Regression tests:** `apps/web/tests/e2e/session-revocation.spec.ts:40`, “the sign-out confirmation is not shown while still authenticated,” and line 51, “the sign-out confirmation is not shown with an authenticated chunked session.”

### Verification

| Check | Result | Evidence |
|---|---|---|
| Baseline reproduction on `3503261` | 5 expected failures: false confirmation and stalled global/local sign-out in both apps | `upgrade/pr66-signout-kfQ0cs/reproduction.log` |
| Session/sign-out and security regression suite | 47 passed | `upgrade/pr66-signout-kfQ0cs/focused-final.log` |
| Fresh full Playwright suite, final code | 905 passed, 260 skipped | `upgrade/pr66-signout-kfQ0cs/full-playwright-ci.log` |
| Seeded audit suite | 88 passed | `upgrade/pr66-signout-kfQ0cs/seeded-audit.log` |
| Isolated unit suite | 158 passed | `upgrade/pr66-signout-kfQ0cs/unit.log` |
| Typecheck / lint / legal | Passed | Local runs |
| Web and admin production builds | Both passed with loopback-only test settings | `upgrade/pr66-signout-kfQ0cs/web-build.log`, `upgrade/pr66-signout-kfQ0cs/admin-build.log` |

The full suite's 260 skips include audit tests run separately with a seed and device-specific exclusions. An earlier full run on the final code reported 904 passed, 260 skipped, and one failure in an unrelated signup test: its text locator matched both the confirmation heading and Next.js's route announcer. That unchanged test passed three isolated repetitions, and the full suite passed on rerun with the normal CI retry setting. Evidence: `upgrade/pr66-signout-kfQ0cs/full-playwright-final.log` and `upgrade/pr66-signout-kfQ0cs/signup-isolated.log`. A still earlier full run was intentionally interrupted after the cookie-write guard was added; its partial results are retained in `upgrade/pr66-signout-kfQ0cs/full-playwright.log` and are not counted above.

No hosted provider or Vercel preview was accessed. A timed-out remote request may not finish in a frozen or terminated serverless instance, so global revocation cannot be guaranteed after a timeout. The standing instruction prohibits staging or committing; no commits were created for these fixes.

## PR #67 P2 review follow-up

Baseline is `9399158` on `fix/security-hardening`. Both defects were reproduced with new tests and the existing application source before patching. The five expected failures are in `pr67-9399158-AFulws/baseline-isolated.log`.

### Finding 1 — The profile sign-out POST waited in the web proxy

- **Root cause.** The profile form submitted to its Server Action through `apps/web/src/proxy.ts:46`. The session refresh awaited `getUser()` in `apps/web/src/backend/supabase/proxy.ts:33` before the action could start its deadline. After loading the profile and stalling that user's mock `/auth/v1/user` response, desktop and mobile browsers retained both session chunks after eight seconds.
- **Fix.** `apps/web/src/frontend/components/sections/profile/ProfileDetailsCard.tsx:53` submits to `apps/web/src/app/api/auth/sign-out/route.ts:3`, which bypasses session refresh through the existing API exclusion in `apps/web/src/proxy.ts:80`. `apps/web/src/backend/handlers/signOut.ts:7` requires the request origin to match and sends a 303 after the shared procedure in `apps/web/src/backend/services/signOut.ts:11`. The procedure still attempts global revocation, keeps the existing deadlines and late-cookie-write guard, and directly expires session cookies on fallback.
- **Regression tests.** `apps/web/tests/e2e/session-revocation.spec.ts:69`, “sign-out from /profile clears the session cookie even when /auth/v1/user stalls,” and `:101`, “the profile sign-out route requires a same-origin POST.”

### Finding 2 — Fallback left pending OAuth verifiers in the browser

- **Root cause.** At the pinned comparison, `apps/web/src/backend/actions/auth.ts:106` and `apps/admin/src/backend/actions/auth.ts:105` suppressed SDK cookie writes during fallback and expired only the session key and its chunks. After a mock global logout 503, the legacy verifier, the flow index and the per-flow verifier survived. Resuming the pending Google callback in a second tab issued a new session cookie in both apps. The staff callback reached MFA with its new session.
- **Fix.** `apps/web/src/backend/services/signOut.ts:38` and `apps/admin/src/backend/actions/auth.ts:118` explicitly expire the configured project's PKCE cookies at the same host-only root scope as the session. `packages/shared/src/supabaseCookies.ts:2` matches the legacy verifier, the pending-flow index and per-flow slots, including chunks.
- **Regression tests.** `apps/web/tests/e2e/session-revocation.spec.ts:115`, “a pending Google sign-in cannot restore the session after fallback sign-out,” and `apps/web/tests/e2e/admin-session-revocation.spec.ts:45`, “a pending Google sign-in cannot restore the session after fallback staff sign-out.”

### Fresh localhost verification

The final browser run used Node 26.13.0, production-mode web and admin builds, a disposable Postgres database and local provider mocks. The isolated copy excluded environment files and limited networking to loopback. Playwright used four workers and the configured single retry, with zero retries needed in the full run.

| Check | Result | Evidence under `pr67-9399158-AFulws/` |
|---|---|---|
| Baseline with the reproduction tests | Five expected failures across desktop, mobile and admin | `baseline-isolated.log` |
| Sign-out, session revocation and security remediation, including PR #66 | 54 passed, 0 failed | `focused.log` |
| Full Playwright suite on `9399158` plus both fixes | 912 passed, 260 skipped, 0 failed out of 1,172 cases in 3.9 minutes | `full-pinned.log` |
| Seeded security audit | 88 passed, 0 failed | `seeded-audit.log` |
| Security unit suite | 158 passed, 0 failed | `unit-final.log` |
| Forced root typecheck and lint | All 8 typecheck and 3 lint tasks passed | `typecheck-final.log`, `lint-pinned.log` |
| Forced web and admin production builds | Both passed | `build-apps.log` |
| Legal copy check | Passed | `legal-pinned.log` |

The full run's configured skips include cases that require the seeded audit setup and device-specific exclusions. The earlier partial run under Node 26.12.0 is excluded from the full totals. Verification was limited to localhost, so deployed behavior remains unverified. The fixes and regressions are in the working tree under the repository's prohibition on staging and committing.
