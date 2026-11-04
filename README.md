# AyurshuddhiWellness website

Marketing site for AyurshuddhiWellness (Ayurveda and naturopathy clinic, Greater Noida), built from the
Figma file "Explor Template – Rebuild (Mobile-first)". Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4.

## Run it

```bash
npm install
npm run dev          # http://localhost:3000
```

Run every command from the repo root (npm workspaces + Turborepo; Turbo runs each task in every workspace that has it).

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` / `npm run start -w @ayurshuddhi/web` | Production build and server |
| `npm run typecheck` | TypeScript check (generates Next's route types first) |
| `npm run lint` | ESLint (also enforces the frontend / backend / shared / database boundaries) |
| `npm run format` | Prettier |
| `npm run test:e2e` | Builds the site and runs the Playwright tests (navigation, forms, reduced motion, axe accessibility checks). First time: `npx playwright install chromium`. Selected specs: `npm run test:e2e -w @ayurshuddhi/web -- auth book` |
| `npm run test:audit` | Seeds the throwaway test database and runs the security audit specs (see below) |
| `npm run check:legal` | Fails while the legal copy is still a draft |

Copy `apps/web/.env.example` to `apps/web/.env.local` and fill it in. `DATABASE_URL`, `RESEND_API_KEY` and the `NEXT_PUBLIC_SUPABASE_*` keys are required; every other key is optional (its service logs instead of acting until the key is set).

### Security audit specs

`tests/e2e/audit-int-*.spec.ts` and `audit-pen-render.spec.ts` probe access rules, error paths and rendering of hostile stored strings. They need users, a service and bookings that a normal run does not have, so `npm run test:audit` runs them on their own:

1. Playwright starts the same throwaway stack as `test:e2e` (test Postgres, Supabase mock, the site on :3100 and :3101, the admin app on :3200), minus the servers these specs never call.
2. `tests/audit-support/seed.ts` fills the database (members in each state, an admin, a service, bookings with hostile strings) and writes `tests/audit-support/.out/seed.json`.
3. The specs run one at a time. The site and admin logs are copied to `.out/log-web.txt` and `.out/log-admin.txt`, which some specs read to prove the servers log error codes only.

`.out/` is git-ignored. In a plain `npm run test:e2e` these specs skip themselves (no seed). The web and admin apps are rebuilt on each run; run from the repo root or `apps/web`. First time: `npx playwright install chromium`.

## Routes

Site: `/` · `/ayurveda` · `/panchakarma` (one `[service]` template) · `/services` · `/about` · `/blogs` · `/blogs/dinacharya-daily-routine` · `/contact` · `/privacy-policy` · `/terms` · 404 page

Accounts: `/login` · `/signup` · `/forgot-password` · `/reset-password` · `/book` (request a consultation) · `/profile` (your details, consent, upcoming and past consultations). Sign-in runs through Supabase Auth (`/auth/callback`, `/auth/confirm`).

API: `POST /api/book` (consultation request, signed-in members) · `POST /api/contact` (contact message) · `GET /api/me` · `GET /api/services` · `GET /api/practitioners` · `GET /api/availability`.

The profile reads the member's own rows from `booking_requests`: open and confirmed requests dated today or later under _Upcoming consultations_, requests the clinic marked `completed` under _Past visits_. _View notes_ shows that visit's details and the notes the member wrote; the clinic's internal notes are never sent to the browser. _Edit Details_ changes the name and phone (the email is the sign-in and stays fixed).

## How the code is organised

An npm-workspaces monorepo: three Next.js apps, a Sanity Studio and two internal packages, split by responsibility:

```
apps/web/            @ayurshuddhi/web, the Next.js site
  src/
    app/        routing only: thin page / layout / loading / route files
    frontend/   what visitors see
      components/  layout (nav, menu, footer), ui, cards, sections, forms, skeletons
      content/     typed data files: site.ts, services.ts, blogs.ts, about.ts, legal.ts, home.ts
      styles/      globals.css (design tokens), motion.css, skeleton.css
    backend/    server-only code: handlers (API routes), actions (Server Actions), services (profile, consent,
                bookings, email, spam), db/client.ts (the app's Drizzle client), supabase (auth client), env.ts
    shared/     publicEnv.ts (public configuration read by both sides)
  public/  tests/  scripts/
apps/admin/          @ayurshuddhi/admin, staff panel (own hostname, port 3001; same app/backend/frontend split)
apps/blogs/          @ayurshuddhi/blogs, public blog (port 3002) reading Sanity; backend/sanity (client, GROQ queries),
                     api/revalidate (Sanity webhook), RSS, sitemap
apps/studio/         @ayurshuddhi/studio, Sanity Studio: schemaTypes (post, author, category, blockContent, seo),
                     workspaces "production" and "development"
packages/
  db/                @ayurshuddhi/db: Drizzle schema, createDb(url), DB error helpers, drizzle.config.ts
  shared/            @ayurshuddhi/shared: Zod schemas, constants and types used by both the forms and the API
```

- **Packages** are imported by subpath (`@ayurshuddhi/shared/schemas/signin`, `@ayurshuddhi/db/schema`) and compiled by Next from their TypeScript source. Inside a package, use relative imports only. Frontend code must never import `@ayurshuddhi/db` (ESLint enforces it).
- **Design tokens** (colours, type scale, radius, motion) are defined once in `apps/web/src/frontend/styles/globals.css` under `@theme`.
- **Content** lives in `apps/web/src/frontend/content/*.ts`, not in the components. Pages read it through `content/index.ts`, so a CMS can replace it later.
- **Adding a service page**: add an entry to `serviceDetails` in `content/services.ts` and its slug to `SERVICE_SLUGS` in `packages/shared/src/constants.ts`. The `[service]` route picks it up.
- **Adding photos or videos**: put licensed files in `apps/web/public/media/`, set `src` / `videoSrc` in the content files, and record them in `apps/web/public/ASSETS.md`.

## Loading skeletons

Each route has a `loading.tsx` that renders a plain HTML skeleton (`components/skeletons/Skeletons.tsx`) styled by
`styles/skeleton.css` (no JavaScript, reduced-motion safe). Image slots shimmer until the image loads.
To see them in development, set `SKELETON_DEMO_DELAY_MS=1500` in `apps/web/.env.local` and navigate between pages. In production the
pages are static, so skeletons only appear on slow connections or once content comes from a CMS.

## Before launch (TODO)

Search the code for `TODO(` to see every open item. What is left:

- **Clinic content** (`TODO(copy)`): reviewed service intros and FAQ answers, the about-page story blocks and guides, real consented testimonials, the blog article text.
- **Legal** (`TODO(legal)`): privacy policy and terms reviewed for your jurisdiction (`docs/legal-review-checklist.md`).
- **Media** (`TODO(media)`, `TODO(asset)`): compressed hero video with a poster, and the source and licence of every external asset in `apps/web/public/ASSETS.md`.
- **Email** (`TODO(email)`): contact-form notifications through Resend (`CONTACT_TO_EMAIL`, `CONTACT_FROM_EMAIL`, a verified sending domain).
- **Spam** (`TODO(spam)`): Cloudflare Turnstile verification and a rate limiter shared between serverless instances.
- **SEO** (`TODO(seo)`, `TODO(domain)`): geo coordinates, logo and social profiles in the JSON-LD; set `NEXT_PUBLIC_SITE_URL` to the production domain.
- **Reschedule** (`TODO(backend)`): the _Reschedule_ action on upcoming consultations has no flow yet.

## Deploy

Deploys to Vercel (one project, no extra services) with the project's Root Directory set to `apps/web`; Vercel installs from the
repo root and builds the workspace packages with it. Set the variables from `apps/web/.env.example` in the project settings.
Cloudflare Pages works as a fallback. Note that Vercel's free Hobby plan is for non-commercial use.
