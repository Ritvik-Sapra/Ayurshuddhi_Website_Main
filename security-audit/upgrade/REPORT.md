# Dependency upgrade report

Status: full regression completed. Branch `fix/security-hardening`; baseline `bce4f2c`. All tests use local mocks and a disposable local database.

## Runtime and direct dependencies

Versions are lockfile-resolved, not merely the ranges declared at baseline. Internal workspace references remain local workspace links.

| Package | Workspace(s) | Before | After |
|---|---|---|---|
| Node.js (local test runtime) | all | 26.12.0 | 26.13.0 |
| `@axe-core/playwright` | apps/web | 4.13.0 | 4.14.0 |
| `@ayurshuddhi/db` | apps/web, apps/admin | workspace | workspace |
| `@ayurshuddhi/shared` | apps/web, apps/admin | workspace | workspace |
| `@hookform/resolvers` | apps/web | 5.9.1 | 7.0.5 |
| `@marsidev/react-turnstile` | apps/web | 1.6.3 | 1.6.3 |
| `@playwright/test` | apps/web | 1.63.0 | 1.65.0 |
| `@portabletext/react` | apps/blogs | 8.0.1 | 8.0.1 |
| `@portabletext/types` | apps/blogs | 4.0.2 | 4.0.2 |
| `@sanity/eslint-config-studio` | apps/studio | 7.0.0 | 7.0.0 |
| `@sanity/vision` | apps/studio | 6.22.0 | 6.22.0 |
| `@supabase/ssr` | apps/web, apps/admin | 0.12.7 | 0.12.7 |
| `@supabase/supabase-js` | apps/web, apps/admin | 2.117.3 | 2.119.0 |
| `@tailwindcss/postcss` | apps/web, apps/admin, apps/blogs | 4.3.3 | 4.3.5 |
| `@types/node` | apps/web, apps/admin, apps/blogs, packages/db | 20.19.43 | 26.6.6 |
| `@types/react` | apps/web, apps/admin, apps/blogs, apps/studio | 19.3.0 | 19.3.0 |
| `@types/react-dom` | apps/web, apps/admin, apps/blogs | 19.3.0 | 19.3.0 |
| `@vercel/analytics` | apps/web | 2.0.1 | 2.0.1 |
| `@vercel/speed-insights` | apps/web | 2.0.0 | 2.1.0 |
| `clsx` | apps/web | 2.1.1 | 2.1.1 |
| `dotenv` | packages/db | 18.0.7 | 18.0.10 |
| `drizzle-kit` | packages/db | 0.31.11 | 0.31.11 |
| `drizzle-orm` | apps/web, apps/admin, packages/db | 0.45.4 | 0.45.4 |
| `embedded-postgres` | apps/web | 17.10.0-beta.17 | 17.10.0-beta.17 |
| `eslint` | apps/studio | 10.14.0 | 10.14.0 |
| `eslint` | apps/web, apps/admin, apps/blogs | 9.39.5 | 10.14.0 |
| `eslint-config-next` | apps/web, apps/admin, apps/blogs | 16.4.2 | 16.4.5 |
| `framer-motion` | apps/web | 14.9.1 | 14.11.1 |
| `geist` | apps/admin | 1.8.2 | 1.9.2 |
| `lenis` | apps/web | 1.3.26 | 1.3.27 |
| `next` | apps/web, apps/admin, apps/blogs | 16.4.2 | 16.4.5 |
| `next-sanity` | apps/blogs | 13.4.0 | 13.4.0 |
| `postgres` | apps/web, packages/db | 3.4.9 | 4.1.0 |
| `prettier` | root, apps/studio | 3.9.9 | 3.9.10 |
| `react` | apps/web, apps/admin, apps/blogs, apps/studio | 19.3.1 | 19.3.1 |
| `react-dom` | apps/web, apps/admin, apps/blogs, apps/studio | 19.3.1 | 19.3.1 |
| `react-hook-form` | apps/web | 7.89.0 | 7.91.0 |
| `resend` | apps/web | 6.33.0 | 6.37.0 |
| `sanity` | apps/studio | 6.22.0 | 6.22.0 |
| `schema-dts` | apps/web, apps/blogs | 2.1.0 | 2.1.0 |
| `server-only` | apps/web, apps/admin, apps/blogs, packages/db | 0.0.1 | 0.0.1 |
| `styled-components` | apps/studio | 6.6.0 | 6.6.0 |
| `tailwind-merge` | apps/web | 3.7.0 | 3.7.0 |
| `tailwindcss` | apps/web, apps/admin, apps/blogs | 4.3.3 | 4.3.5 |
| `turbo` | root | 2.11.9 | 2.11.10 |
| `typescript` | root | 5.9.3 | 6.0.3 |
| `typescript` | apps/studio | 6.0.3 | 6.0.3 |
| `zod` | apps/web, apps/admin, packages/shared | 4.6.7 | 4.6.7 |

## Security advisory resolution

The online baseline root audit reported 49 affected package entries (3 high, 46 moderate). The final online root and per-workspace audits reported zero entries. These are dependency-entry counts, not counts of distinct advisories. The 18 distinct baseline advisories are listed below; `advisory-identifiers.json` records GitHub identifier lookups.

| Affected package | Advisory | CVE | Remediation |
|---|---|---|---|
| js-yaml | [GHSA-2883-xcg3-v3hh](https://github.com/advisories/GHSA-2883-xcg3-v3hh) | CVE-2026-84375 | 3.13.1 → 3.15.2 via @vercel/frameworks override |
| undici | [GHSA-2m5v-pch6-74hx](https://github.com/advisories/GHSA-2m5v-pch6-74hx) | CVE-2026-109383 | 7.29.1 → 7.30.1 via dts-plugin override |
| undici | [GHSA-4qv8-2p9j-2685](https://github.com/advisories/GHSA-4qv8-2p9j-2685) | CVE-2026-109924 | 7.29.1 → 7.30.1 via dts-plugin override |
| undici | [GHSA-4w7w-5xrc-9h26](https://github.com/advisories/GHSA-4w7w-5xrc-9h26) | CVE-2026-109829 | 7.29.1 → 7.30.1 via dts-plugin override |
| js-yaml | [GHSA-52cp-r559-cp3m](https://github.com/advisories/GHSA-52cp-r559-cp3m) | CVE-2026-59869 | 3.13.1 → 3.15.2 via @vercel/frameworks override |
| undici | [GHSA-55wc-3pg8-jfw6](https://github.com/advisories/GHSA-55wc-3pg8-jfw6) | CVE-2026-87029 | 7.29.1 → 7.30.1 via dts-plugin override |
| js-yaml | [GHSA-5p4m-2wfm-xmqj](https://github.com/advisories/GHSA-5p4m-2wfm-xmqj) | None listed | 3.13.1 → 3.15.2 via @vercel/frameworks override |
| esbuild | [GHSA-67mh-4wv8-2f99](https://github.com/advisories/GHSA-67mh-4wv8-2f99) | None listed | 0.18.20 → 0.28.2 via scoped loader override |
| smol-toml | [GHSA-7w5x-hrqm-74c2](https://github.com/advisories/GHSA-7w5x-hrqm-74c2) | CVE-2026-85730 | 1.5.2 → 1.9.1 via @vercel/frameworks override |
| undici | [GHSA-9fm3-97px-rjf6](https://github.com/advisories/GHSA-9fm3-97px-rjf6) | CVE-2026-109932 | 7.29.1 → 7.30.1 via dts-plugin override |
| undici | [GHSA-f72v-6w45-q472](https://github.com/advisories/GHSA-f72v-6w45-q472) | CVE-2026-109841 | 7.29.1 → 7.30.1 via dts-plugin override |
| minimatch | [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249) | CVE-2026-118764 | 10.2.6 → 11.0.5 via v10 override |
| js-yaml | [GHSA-h67p-54hq-rp68](https://github.com/advisories/GHSA-h67p-54hq-rp68) | CVE-2026-53550 | 3.13.1 → 3.15.2 via @vercel/frameworks override |
| js-yaml | [GHSA-mh29-5h37-fv8m](https://github.com/advisories/GHSA-mh29-5h37-fv8m) | CVE-2025-64718 | 3.13.1 → 3.15.2 via @vercel/frameworks override |
| undici | [GHSA-qrxm-fqhp-jwvm](https://github.com/advisories/GHSA-qrxm-fqhp-jwvm) | CVE-2026-87018 | 7.29.1 → 7.30.1 via dts-plugin override |
| smol-toml | [GHSA-r4xh-jqrq-34v2](https://github.com/advisories/GHSA-r4xh-jqrq-34v2) | None listed | 1.5.2 → 1.9.1 via @vercel/frameworks override |
| smol-toml | [GHSA-v3rj-xjv7-4jmq](https://github.com/advisories/GHSA-v3rj-xjv7-4jmq) | None listed | 1.5.2 → 1.9.1 via @vercel/frameworks override |
| undici | [GHSA-xjj6-f33q-929c](https://github.com/advisories/GHSA-xjj6-f33q-929c) | CVE-2026-109869 | 7.29.1 → 7.30.1 via dts-plugin override |

The `undici` flagged by npm was a real `node_modules` copy: `sanity → @sanity/cli → @sanity/workbench-cli → @module-federation/vite → @module-federation/dts-plugin → undici 7.29.1`. It is now 7.30.1. Node 26.13.0 separately reports built-in Undici 8.12.2; changing Node alone did not replace the bundled copy. Trace files for every group are `traces-*.txt`. The other affected paths were `drizzle-kit → @esbuild-kit/esm-loader → @esbuild-kit/core-utils → esbuild`; `sanity → @sanity/cli → @vercel/frameworks → js-yaml/smol-toml`; and ESLint/TypeScript ESLint/Sanity tooling → minimatch. The lockfile tree resolves without the prior invalid Vite/esbuild placement.

Next 16.4.5 also contains the fixes described in the [official release](https://github.com/vercel/next.js/releases/tag/v16.4.5); the baseline npm audit did not list those as separate advisories.

## Compatibility and breaking changes

- Node 26.13.0 is pinned in `.nvmrc` and package engines; Vercel deploys by major and rolls out patches independently. Before deployment, confirm each project uses Node 26.x in Vercel settings. Dashboard settings were not accessed.
- TypeScript 7.0.2 is deferred: [typescript-eslint supports <6.1](https://typescript-eslint.io/users/dependency-versions/). Both root and Studio use 6.0.3. ESLint 10.14.0 is supported by the installed Next config and Studio config; typecheck and lint pass.
- Postgres.js 4 changes parameter type inference and non-UTC date handling. The checked schema uses timezone-aware timestamps in string mode; no application backend `new Date` call was found. Existing booking and security regression tests passed; non-UTC database/session combinations were not exhaustively verified. See [upstream upgrade notes](https://github.com/porsager/postgres#upgrading-from-v3).
- Next 16.4.2 → 16.4.5 is a patch. The [Next 16 codemod](https://nextjs.org/docs/app/guides/upgrading/version-16) targets major migration transforms; none applied. Cookies, proxy behavior and server actions were exercised by unchanged security tests.
- The minimatch and esbuild overrides cross upstream dependency ranges. Forced lint, the local Studio build and Drizzle SQL generation against a temporary directory passed, but do not prove every CLI and glob path is compatible. Review these overrides as upstream dependencies update. Drizzle SQL was not applied to any database.

## Test results

Each group passed typecheck, lint and separate web/admin builds. The Node results were accepted from the earlier run. Logs are in this directory.

| Group | Affected tests | Logs |
|---|---|---|
| Node | 158 unit passed | `baseline-unit.log` |
| TypeScript/ESLint/Turbo | 158 unit passed | `tooling-unit.log` |
| Data/backend | 158 unit + 55 security browser tests passed | `data-unit.log`, `data-security-e2e.log` |
| Framework | 158 unit + 55 security browser tests passed | `framework-unit.log`, `framework-security-e2e.log` |
| Playwright | 158 unit + 55 security browser tests passed | `test-tooling-unit.log`, `test-tooling-e2e.log` |
| Styling/tooling | 48 accessibility/SEO tests passed, 28 skipped | `remaining-tooling-e2e.log` |
| Remaining runtime | 181 form, booking, auth and email tests passed | `remaining-runtime-e2e.log` |
| High advisory overrides | 158 unit passed; local Studio build passed | `advisory-unit.log`, `advisory-build-studio-local.log` |
| Moderate advisory overrides | 158 unit passed; Studio build and Drizzle generate passed | `moderate-unit.log`, `moderate-build-studio-local.log`, `moderate-drizzle-generate.log` |
| Exact direct pins | 158 unit passed; `npm ci --dry-run --offline` passed | `pin-unit.log`, `pin-ci-dry-run.log` |

An initial full unit run produced one failure because it ran concurrently with the E2E test database; `rateLimit.unit.ts` expects that port to be unavailable. See `full-unit.log`. After the E2E servers stopped, the rerun passed all 158 (`full-unit-retry.log`).

Full regression: **889 passed, 260 skipped** across desktop, mobile and admin (`full-e2e.log`); **88 passed** in the separately seeded integration/penetration audit (`full-audit.log`); **158 passed** in the isolated unit rerun (`full-unit-retry.log`). Of the browser skips, 176 audit cases were covered by the separate seeded run; 84 were project-specific mobile/desktop exclusions. Final legal check passed (`final-legal.log`); uncached typecheck and lint and separate web/admin builds passed in the final pin group (`pin-typecheck.log`, `pin-lint.log`, `pin-build-web.log`, `pin-build-admin.log`).

The local response samples (`final-header-samples.json`) retained CSP `frame-ancestors 'none'`, X-Frame-Options `DENY`, nosniff and the expected referrer policies; admin login returned `Cache-Control: no-store`. The web confirmation regression asserted Secure, HttpOnly and SameSite=Lax session cookies. A separate mocked local admin sign-in confirmed the same flags and host-only scope (`final-admin-cookie-flags.json`). HSTS on the production edge cannot be verified on local HTTP.

## Deferred and out of scope

- Root `npm run build` is not an acceptance gate: Studio auto-updates request a remote Sanity CDN version and the local-only sandbox blocks it; the same failure is documented in `../build.log` from the unchanged baseline. Web and admin builds are run separately. A separate local Studio build passed using `--no-auto-updates`, which does not test that remote auto-update path.
- `embedded-postgres` remains at the existing `17.10.0-beta.17`: the package publishes no stable version, and a newer 18.x beta was outside the stable-release requirement.
- TypeScript 7 is deferred as above; production dashboard settings and live services were not queried.
- Next 16.4.5 pins its own PostCSS dependency at 8.5.23; Tailwind uses PostCSS 8.5.32. The upstream-pinned Next copy is deferred rather than overridden without an advisory. See `traces-final-installed.txt`.

## Rollback

Revert the relevant commit on a separate branch; dependent later commits may require conflict resolution. To restore the complete pre-upgrade state, revert these commits in reverse order.

| Group | Commit to revert |
|---|---|
| Direct version pins | `f553fe6` |
| Moderate build-tool advisories | `a04dc4d` |
| High transitive advisories | `38e996a` |
| Remaining runtime dependencies | `5d075ab` |
| Styling and development tooling | `db4fcde` |
| Playwright | `e79c433` |
| Next.js | `c8cd291` |
| Data and authentication | `369440a` |
| TypeScript, ESLint and Turbo | `641920f` |
| Node runtime | `a1a21ea` |
