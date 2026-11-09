# Dependency upgrade inventory

2026-11-09. Targets are npm registry `latest` stable versions; actual lockfile resolution and advisory clearance require verification after installation. No production settings were queried. Registry evidence: `registry-versions.txt`; online root and per-workspace audits: `audit-before-*.json`.

Node 26.13.0 is latest LTS; local runtime was 26.12.0. [Vercel supports Node 26.x](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions): select 26.x in each project settings before a later deployment; exact dashboard settings were not inspected. No CI config or .nvmrc was found. Packages with no listed engine do not specify a Node minimum in their npm metadata. Latest target requirements: Next >=20.9; Supabase >=22; postgres >=18; Playwright >=20; TypeScript >=16.20; ESLint ^20.19 || ^22.13 || >=24; PostCSS ^10 || ^12 || >=14. Node 26 LTS satisfies these declared ranges.

| Package | Current | Stable target | Expected changes | Risk |
|---|---|---|---|---|
| Node.js | 26.12.0 (local); no engines/.nvmrc/CI version found | 26.13.0 LTS | Runtime behavior; Vercel supports 26.x; advisory resolution unverified | medium |
| next / eslint-config-next | 16.4.2 | 16.4.5 | Patch; request APIs and proxy security regression; advisory resolution unverified | high |
| react / react-dom | 19.3.1 | 19.3.1 | Already current; advisory resolution unverified | medium |
| @supabase/supabase-js | 2.117.3 | 2.119.0 | Auth/session behavior; advisory resolution unverified | high |
| @supabase/ssr | 0.12.7 | 0.12.7 | Cookie handling; already current; advisory resolution unverified | high |
| drizzle-orm | 0.45.4 | 0.45.4 | Already current; postgres driver compatibility; advisory resolution unverified | high |
| drizzle-kit | 0.31.11 | 0.31.11 | Already current; transitive esbuild advisory remains; advisory resolution unverified | high |
| postgres | 3.4.9 | 4.1.0 | Major; Date parameter typing and ESM behavior; advisory resolution unverified | high |
| zod | 4.6.7 | 4.6.7 | Already on v4; advisory resolution unverified | medium |
| @playwright/test | 1.63.0 | 1.65.0 | Browser binaries and test behavior; advisory resolution unverified | medium |
| typescript | 5.9.3 (root), 6.0.3 (Studio) | 7.0.2 | Major compiler changes and tool compatibility; advisory resolution unverified | high |
| eslint | 9.39.5 (apps), 10.8.1 declared (Studio) | 10.14.0 | Major; config and plugin compatibility; advisory resolution unverified | high |
| tailwindcss / @tailwindcss/postcss | 4.3.3 (lockfile; check per workspace) | 4.3.5 | CSS output; advisory resolution unverified | medium |
| postcss | 8.5.32 | 8.5.32 | Already current at root; advisory resolution unverified | low |
| turbo | 2.11.9 | 2.11.10 | Patch; advisory resolution unverified | low |

## Online audit baseline

Root audit reports 49 affected package entries: 3 high, 46 moderate. Transitive package entries may repeat the same advisory. All direct advisory records from the root audit follow; no remediation has yet been verified.

| Affected package | Severity | Advisory | Affected range | Planned resolution |
|---|---|---|---|---|
| esbuild | moderate | [esbuild enables any website to send any requests to the development server and read the response](https://github.com/advisories/GHSA-67mh-4wv8-2f99) | `<=0.24.2` | Unverified; resolve through affected dependency chain and re-audit. |
| js-yaml | moderate | [js-yaml has prototype pollution in merge (<<)](https://github.com/advisories/GHSA-mh29-5h37-fv8m) | `<3.14.2` | Unverified; resolve through affected dependency chain and re-audit. |
| js-yaml | moderate | [JS-YAML: Quadratic-complexity DoS in merge key handling via repeated aliases](https://github.com/advisories/GHSA-h67p-54hq-rp68) | `<3.15.0` | Unverified; resolve through affected dependency chain and re-audit. |
| js-yaml | high | [js-yaml: YAML merge-key chains can force quadratic CPU consumption](https://github.com/advisories/GHSA-52cp-r559-cp3m) | `>=3.0.0 <3.15.0` | Unverified; resolve through affected dependency chain and re-audit. |
| js-yaml | high | [JS-YAML: Quadratic CPU consumption in !!omap resolution (3.x and 4.x) — CVE-2026-59870 fix not backported](https://github.com/advisories/GHSA-5p4m-2wfm-xmqj) | `>=3.0.0 <3.15.1` | Unverified; resolve through affected dependency chain and re-audit. |
| js-yaml | high | [js-yaml: maxTotalMergeKeys does not limit CPU use for empty merge sources](https://github.com/advisories/GHSA-2883-xcg3-v3hh) | `>=3.0.0 <3.15.2` | Unverified; resolve through affected dependency chain and re-audit. |
| minimatch | moderate | [minimatch has potential denial of service via globparts amplification](https://github.com/advisories/GHSA-g3hv-75wg-m249) | `>=7.0.0 <11.0.1` | Unverified; resolve through affected dependency chain and re-audit. |
| smol-toml | moderate | [smol-toml: Denial of Service via TOML documents containing thousands of consecutive commented lines](https://github.com/advisories/GHSA-v3rj-xjv7-4jmq) | `<1.6.1` | Unverified; resolve through affected dependency chain and re-audit. |
| smol-toml | high | [smol-toml: Denial of Service via malformed TOML documents](https://github.com/advisories/GHSA-7w5x-hrqm-74c2) | `<=1.7.0` | Unverified; resolve through affected dependency chain and re-audit. |
| smol-toml | moderate | [smol-toml: Quadratic-time parse() from parseKey rescanning to end of document on each key line](https://github.com/advisories/GHSA-r4xh-jqrq-34v2) | `<=1.8.0` | Unverified; resolve through affected dependency chain and re-audit. |
| undici | moderate | [undici vulnerable to Denial of Service via unbounded memory in the EventSource parser](https://github.com/advisories/GHSA-4qv8-2p9j-2685) | `>=7.0.0 <7.30.1` | Unverified; resolve through affected dependency chain and re-audit. |
| undici | moderate | [undici vulnerable to Subresource Integrity bypass via non-lowercase algorithm tokens](https://github.com/advisories/GHSA-f72v-6w45-q472) | `>=7.15.0 <7.30.1` | Unverified; resolve through affected dependency chain and re-audit. |
| undici | high | [undici vulnerable to Denial of Service via unhandled error on excessive content-encodings](https://github.com/advisories/GHSA-xjj6-f33q-929c) | `>=7.18.0 <7.30.1` | Unverified; resolve through affected dependency chain and re-audit. |
| undici | high | [undici vulnerable to cache poisoning and cross-user disclosure via cross-origin redirects](https://github.com/advisories/GHSA-4w7w-5xrc-9h26) | `>=7.0.0 <7.30.1` | Unverified; resolve through affected dependency chain and re-audit. |
| undici | high | [undici vulnerable to TLS certificate validation bypass via dropped tls options in Agent](https://github.com/advisories/GHSA-2m5v-pch6-74hx) | `>=7.0.0 <7.30.1` | Unverified; resolve through affected dependency chain and re-audit. |
| undici | high | [undici vulnerable to Denial of Service via TLS 1.2 certificate-changing renegotiation](https://github.com/advisories/GHSA-qrxm-fqhp-jwvm) | `>=7.0.0 <7.30.1` | Unverified; resolve through affected dependency chain and re-audit. |
| undici | moderate | [undici WebSocket client vulnerable to Denial of Service via unbounded automatic PONG buffering](https://github.com/advisories/GHSA-9fm3-97px-rjf6) | `>=7.0.0 <7.30.1` | Unverified; resolve through affected dependency chain and re-audit. |
| undici | moderate | [undici vulnerable to Denial of Service via unhandled exception in the decompress interceptor](https://github.com/advisories/GHSA-55wc-3pg8-jfw6) | `>=7.15.0 <7.30.1` | Unverified; resolve through affected dependency chain and re-audit. |

## Migration references

- [Node 26 LTS](https://nodejs.org/uk/blog/release/v26.13.0)
- [Next.js 16 upgrade and codemod](https://nextjs.org/docs/app/guides/upgrading/version-16): already on 16; no major upgrade is planned, so inspect applicability before running transforms.
- [React 19 upgrade guide](https://react.dev/blog/2024/04/25/react-19-upgrade-guide): already on 19.
- [Zod v4 migration](https://zod.dev/v4/changelog): already on v4.
- [Drizzle releases](https://orm.drizzle.team/docs/latest-releases) and [Postgres.js v3 upgrade notes](https://github.com/porsager/postgres#upgrading-from-v3): driver v4 changes parameter typing.
- [Supabase JS changelog](https://github.com/supabase/supabase-js/releases) and [Playwright release notes](https://playwright.dev/docs/release-notes).
- [TypeScript 7 release notes](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/): validate compatibility with Next, ESLint, and Studio before adopting.

## Final target decisions

The table above records the baseline assessment. Actual pinned versions and advisory outcomes are in `REPORT.md`. TypeScript 7 is deferred because the installed TypeScript ESLint toolchain supports TypeScript below 6.1; root and Studio are pinned to 6.0.3. Node 26.13.0 was tested locally; Vercel chooses a 26.x runtime and controls its patch version. The online post-upgrade audit returned zero entries for the root and each workspace. The remediation uses scoped overrides for upstream transitive dependencies; see the report for compatibility limits and full paths.
