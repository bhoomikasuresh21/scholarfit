# Deployment Prep and Configurable Legal Details Implementation Plan

**Goal:** Prepare the app for the chosen low-cost hosting stack without publishing it yet, and replace hard-coded legal/contact copy with configurable placeholders.

**Architecture:** The browser keeps calling one origin. Next.js rewrites `/api/v1/*` to a configurable API host (`API_PROXY_TARGET`), so local development and Vercel use the same client code. Public site details live in `NEXT_PUBLIC_*` variables with safe placeholder defaults and are rendered in the footer and a `/legal` page. A deployment guide records the Vercel + Neon/Supabase + managed API host steps and the pre-launch checklist.

**Tech Stack:** Next.js 16, TypeScript, environment variables, Markdown docs.

**Spec:** docs/architecture.md, docs/progress.md, user's low-cost stack decisions.

## Global Constraints

- No VPS, no custom domain, no public link yet.
- No secrets in `NEXT_PUBLIC_*` values or source control.
- Admin email will be supplied later; no password is requested or stored by the app docs.
- Official-source-only scholarship data; no records seeded by this slice.

---

### Task 1: Configurable API proxy target

**Files:** `apps/web/next.config.ts`, `.env.example`

- [x] Read `API_PROXY_TARGET` with a localhost fallback and use it for the `/api/v1/:path*` rewrite.
- [x] Document the variable in `.env.example`.
- [x] Verify local rewrite still targets `127.0.0.1:8000` when unset.

### Task 2: Public legal/contact placeholders

**Files:** `apps/web/src/lib/site-config.ts`, `apps/web/src/components/SiteFooter.tsx`, `apps/web/src/app/layout.tsx`, `apps/web/src/app/legal/page.tsx`

- [x] Define public, non-secret settings with placeholder defaults.
- [x] Add a global footer with disclaimer, Privacy & terms and Contact links.
- [x] Add `/legal` explaining data stored, no Aadhaar/bank/certificate files, rule-based eligibility, and placeholder contact details.
- [x] Keep all values overridable through `NEXT_PUBLIC_*` environment variables.

### Task 3: Deployment guide and progress notes

**Files:** `docs/deployment.md`, `docs/progress.md`

- [x] Document Vercel web, Neon/Supabase Postgres, and a small managed API host (not a VPS).
- [x] Document env vars, migrations, taxonomy seeding, one-off admin creation, and the pre-launch checklist.
- [x] Mark this slice done in `docs/progress.md`.

### Task 4: Verification

- [x] `npx tsc --noEmit` clean.
- [x] `npm run build` succeeds with `/legal` included.
- [x] Live pages `/`, `/legal`, `/admin/classifications` return 200.
- [x] Commit and push the milestone.
