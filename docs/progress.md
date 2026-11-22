# Progress Tracker

## Done

- [x] Repository foundation: `.gitignore`, `.env.example`, `README.md`
- [x] Documentation: architecture, setup, progress, implementation plan
- [x] FastAPI backend skeleton with `/api/v1/health`
- [x] Health endpoint test (pytest)
- [x] Docker Compose definition (Postgres+pgvector, Redis, MinIO)
- [x] Git repository initialized
- [x] Next.js web skeleton + landing page (`npm run build` verified)
- [x] Pure eligibility rule engine + 7 unit tests (TDD: red then green)
- [x] Application readiness engine + 5 unit tests (documents counted as
      verified / claimed-only; 13 tests total passing)
- [x] Docker Desktop working: WSL 2 repaired (`wsl --update`), daemon running
      (`docker info` OK), Postgres+pgvector and Redis containers up and healthy.
- [x] Deferred MinIO: the public `minio/minio` Docker Hub repo returns 404;
      object storage will be added with a verified image when document upload
      is implemented (no code depends on it yet).
- [x] Database integration: SQLAlchemy async engine/session, `get_db()`,
      Alembic baseline migration applied, `/api/v1/health/db` readiness check
      (15 tests passing, ruff clean, live uvicorn verified).
- [x] Student profile (first DB-backed feature): `StudentProfile` model,
      Pydantic create/read schemas, `POST /api/v1/profiles` and
      `GET /api/v1/profiles/{id}`, 409 on duplicate email, Alembic migration,
      dedicated `scholarfit_test` database (20 tests passing).
      Note: tests share one long-lived `TestClient` portal because an async
      SQLAlchemy pool cannot be reused across separate event loops.
- [x] Student profile form on the website (`/profile`): create and reload a
      profile through a same-origin Next.js rewrite to FastAPI (no CORS), with
      friendly validation/error messages. Verified with `tsc --noEmit`, live
      page checks, and a POST+GET round trip through the proxy.

- [x] Classification/scholarship database layer: `classification_categories`
      (47 seeded taxonomy values), `scholarships` (verified metadata + official
      URL), `scholarship_classifications` link table, `scholarship_rules`;
      Alembic head `a95a460dcae4`, idempotent `python -m app.db.seed` (25 tests
      passing, ruff clean).
- [x] Classification + scholarship API: taxonomy listing/filtering and admin
      create/deactivate, scholarship create with categories and published rules
      (duplicate slug/URL → 409, official URL required), discovery filters
      (AND across dimensions, OR within a dimension, text search), detail by
      slug. 32 tests passing, ruff clean. Admin endpoints are unauthenticated
      for now and must be protected before public deployment.
- [x] Advanced Student Eligibility Profile (additive): 22 optional columns on
      `StudentProfile` (including distinct `is_single_child`,
      `is_only_girl_child`, `is_single_parent` fields), extended create/read
      schemas with 0-100 disability percentage validation, `PATCH
      /api/v1/profiles/{id}` for partial updates, Alembic head
      `9054cbe93405` (upgrade and downgrade verified). 38 tests passing, ruff
      clean. No public list endpoint; no certificate storage; no Aadhaar/bank.
- [x] Explainable matching API: `POST /api/v1/matches` bridges saved profiles
      and stored `scholarship_rules` into the pure eligibility engine. Returns
      status, per-criterion reasons, matched/missing/not-matched fields, and a
      clear explanation when a scholarship has no published rules. Category
      filters only narrow candidates and never change results. 48 tests
      passing, ruff clean.
- [x] Web UI slice: `/scholarships` with six-dimension filters, search,
      verification badges, official links, and per-scholarship match
      explanations; `/profile` extended to seven sections with conditional
      disability/single-parent questions, completeness indicator, POST/PATCH
      save, and a link into discovery; `/admin/classifications` for taxonomy,
      sourced scholarship creation, and deactivation. Shared `src/lib/api.ts`
      and typed scholarship/profile models. `tsc --noEmit` and `next build`
      pass. Admin pages remain unauthenticated — do not deploy publicly yet.
- [x] Documents & readiness slice: `student_documents` table separates a
      student claim from admin verification; profile-aware document catalog
      (income, caste, EWS, minority, disability, orphan, single-parent,
      ex-servicemen and base documents); `GET/PUT
      /api/v1/profiles/{id}/documents`, admin verify endpoint, and
      `POST /api/v1/readiness` returning an explainable 0-100 score with
      components and blockers. `/readiness` page loads the checklist, records
      claims, and shows the score. Verification is never self-granted; no
      document files or account numbers are stored. Alembic head
      `86e429005d5b`. 64 tests passing, ruff clean, `tsc` and `next build`
      pass.
- [x] Deadline intelligence slice: scholarships store an optional
      `application_deadline` and `deadline_notes`; a pure deadline evaluator
      returns open / due soon / expired / unknown, days remaining and a human
      label (today is still actionable, 14 days is the due-soon boundary).
      `GET /api/v1/profiles/{id}/deadlines` reuses matching and returns dated
      scholarships sorted by date with eligibility status; undated records are
      excluded and expired ones stay visible. Discovery cards show deadline
      badges, the admin form accepts a published date, and `/readiness` shows
      an upcoming-deadlines panel with official links. Alembic head
      `203e09b0c1c5`. 75 tests passing, ruff clean, `tsc` and `next build`
      pass.
- [x] Application tracker slice: `student_applications` table stores a
      student's self-reported stage for one sourced scholarship (one row per
      profile + scholarship), with optional private notes and automatic
      submitted/decided timestamps. `POST/GET/PATCH/DELETE
      /api/v1/profiles/{id}/applications` give create, list, stage update and
      remove; a duplicate returns 409. `/applications` shows stage, deadline,
      notes and official link; discovery cards have "Save to tracker". States
      are student-reported, never an official outcome. Alembic head
      `129f0a76edbe`. 82 tests passing, ruff clean, `tsc` clean.
- [x] Accounts, ownership, admin protection and audit: email/password
      registration and sign-in with scrypt hashing and revocable HttpOnly
      sessions (Bearer accepted for API clients), `/auth/me`, logout, and a
      `/login` page with register/sign-in tabs. Every profile-scoped endpoint
      verifies the signed-in owner; another student gets 404 rather than
      confirming a profile exists. All `/admin/*` writes require an admin role.
      `student_profiles.user_id` links a profile to its account. Audit events
      record registrations, sign-ins, profile/document/application changes and
      admin actions, visible at `GET /api/v1/admin/audit/events`. Migration
      `898d8914b4e7`. 92 tests passing, ruff clean, `tsc` and `next build` pass.
      Admin pages still need real records and a verification workflow before
      launch.
- [x] Scholarship import and verification workflow: JSON bulk import with
      per-row validation, duplicate slug/URL handling, dry-run preview, official
      domain enforcement (`.gov.in`, `.nic.in`, `.ac.in`, `.edu.in`,
      `aicte-india.org`, extendable via `EXTRA_OFFICIAL_DOMAINS`), and an audit
      event for every imported row. Imported records always start `unverified`;
      an administrator can mark a record verified only after checking the
      official source and only when it has at least one published rule, or
      reject it with a required reason. Admin UI includes a verification queue.
      No scholarship data is seeded by the application.

## Stack decisions (2026-11-22)

- Web hosting: Vercel, on the free deployment URL for now. No custom domain yet.
- Database: Supabase PostgreSQL (region `ap-northeast-1`), connected through the
  transaction pooler.
- API hosting: Vercel Python Function, deployed at https://scholarfit-api.vercel.app.
- Email: optional until Resend is configured for reminders and password reset.
- AI: local Ollama during development; no paid GPU host at this stage. The
  assistant is grounded only in verified records, cites official URLs and never
  decides eligibility. It falls back to a deterministic, cited answer when
  Ollama is unavailable.
- Legal/contact: configurable placeholders for this college/student project;
  real details later.
- Admin: the first administrator's email will be supplied by the project owner.
  Never ask for or store a password in source control.

## Blocked (needs user action before public launch)

- Admin review/verification of the first six sourced records (they are imported
  as unverified and show an "unverified" badge in discovery).
- First administrator account (email supplied by the owner; password set
  locally through `ADMIN_PASSWORD`, never committed).
- Legal/contact: contact email supplied; legal notice remains a placeholder for
  the college project. Document uploads intentionally deferred — no certificate
  files are stored.
- Deployment accounts: Supabase is connected and migrated; Vercel login and the
  API host deployment are in progress.
- Email provider for reminder *delivery* (Resend API key + verified sender
  domain). In-app reminders and the delivery log already work without it.
- Public deployment is deliberately not done until accounts, real records and
  hosting are ready.

## Next

- [x] Task 4: engine bridge + `POST /api/v1/matches` (seven scenario tests)
- [x] Task 5: web UI — discovery filters, advanced profile sections, admin
- [x] Six sourced records imported from official portals (all remain
      `unverified` until an administrator reviews them)
- [x] Application tracker: self-reported stages, private notes, official links
- [x] Deadline intelligence: published dates, due-soon states, profile deadline list
- [x] Accounts, ownership and admin authentication
- [x] Scholarship import and verification workflow (CLI import, official-source
      checks, admin verify/reject queue)
- [x] First import template and documented official-source rules
- [x] Deployment prep: configurable API proxy target, public legal/contact
      placeholders, `/legal` page, footer, and `docs/deployment.md` for
      Vercel + Neon/Supabase + a small managed API host
- [x] First batch of six genuine sourced records (official URLs and published
      criteria captured; admin verification still pending)
- [x] In-app reminders and private notification log (saved scholarships are
      covered by the application tracker's "interested" stage; email delivery
      is a later adapter)
- [x] Notification schedule and delivery log (in-app refresh + read state;
      external email delivery still needs a provider)
- [x] Grounded AI assistant: verified-record retrieval, official citations,
      optional local Ollama with deterministic fallback, no eligibility verdicts
- [x] Admin verification workflow for student documents and review page
- [x] Readiness integration on scholarship cards (targeted checklist per scheme)
- [x] Optional email delivery adapter with admin-triggered sends, delivery log,
      and a safe no-op when no provider is configured
- [x] Combination checker: published pair rules only, no guessing, admin rule
      entry and a student-facing page
- [x] Renewal assistant: private per-year renewal plans for awarded schemes,
      re-checking published rules and suggesting documents without claiming an
      official renewal outcome. Alembic head `d30379e558fa`. 136 tests passing,
      ruff clean, `tsc` and `next build` clean.
  - [x] Side-by-side scholarship comparison: up to four sourced schemes with
      deadline, verification state, published criteria and your own explanation
      lined up in columns. Reuses the deterministic matching API. No new backend
      tables or invented rules.

## First sourced batch (2026-11-22)

Six records were imported from official portals with `verification_status =
unverified`. They are visible in discovery but clearly marked as unverified;
an administrator must review the published criteria and official URL before
verification. No certificate files, Aadhaar numbers or bank details were used.

- `sc-post-matric-scholarship-goi-karnataka` — Karnataka SSP; deadline 31 Jan
  2027; SC, Karnataka, family income up to ₹2.5 lakh.
- `pre-matric-sc-classes-1-to-8-karnataka` — Karnataka SSP; SC, pre-matric,
  family income below ₹6 lakh.
- `aicte-saksham-scholarship-differently-abled` — AICTE; disability ≥40%,
  income below ₹8 lakh, diploma/undergraduate at an AICTE-approved institution.
- `post-matric-scholarship-minority-communities-nsp` — MoMA/NSP; notified
  minority community, ≥50% marks, income up to ₹2 lakh.
- `post-matric-obc-ebc-dnt-nsp` — NSP; OBC/EBC/DNT, income up to ₹2.5 lakh.
- `post-matric-scholarship-st-nsp` — NSP; ST, income up to ₹2.5 lakh.

Source file: `data/scholarships/karnataka-india-2026-01.json`. Re-import is
idempotent: duplicate slugs are skipped. A live match smoke with a Karnataka SC
profile correctly produced `eligible` for the SC record, `missing_information`
for the minority record (no minority status supplied), and `not_eligible` for
the mismatched records.

## In-app reminders (2026-11-22)

A private reminder inbox is available at http://localhost:3000/notifications.
Refreshing a profile derives reminders from tracked application deadlines
(approaching or expired) and from required documents still marked missing.
Reminders are stored per profile, keyed by `(profile, kind, reference)`, so a
refresh never duplicates them. Students can mark them read. A future email
adapter can read the same log without changing the UI.

API endpoints (all require a signed-in owner or an admin):

- `POST /api/v1/profiles/{profile_id}/notifications/refresh`
- `GET /api/v1/profiles/{profile_id}/notifications`
- `PATCH /api/v1/notifications/{notification_id}`

This is guidance, not an official notice. No email is sent until a provider is
configured.

## Grounded AI assistant (2026-11-22)

Available at https://scholarfit-beige.vercel.app/assistant. It retrieves only
scholarships that an administrator has verified, builds a context from their
published rules, and asks a locally running Ollama model to explain them with
official citations. If Ollama is not running, the API returns a deterministic
extractive answer from the same verified records (`offline-extractive`). The
system prompt forbids an eligibility verdict, and the response always includes
a "not an official decision" disclaimer. Unverified and rejected records are
never used as context.

On 2026-11-22 all six sourced records were reviewed against their official
source links and marked `verified` by the project admin. Live test: asking about
published post-matric rules returned `grounded: true`, five official citations,
and no eligibility decision.

Environment settings (see `.env.example`): `OLLAMA_BASE_URL`, `OLLAMA_MODEL`,
`OLLAMA_TIMEOUT_SECONDS`, `ASSISTANT_CONTEXT_LIMIT`. A verified record is required
before the assistant can say anything about a specific scheme.

The assistant page now checks the signed-in user before showing the question form.
Visitors who are not signed in see a clear sign-in link instead of being silently
redirected when they press **Ask**. The offline answer text was also rewritten to
read as a direct answer ("Here is what the verified records say…") while keeping
the rule that ScholarFit never decides eligibility.

## Admin document review (2026-11-22)

Admins can now find profiles and verify claimed documents at
http://localhost:3000/admin/documents. The page uses a new admin-only
`GET /api/v1/admin/profiles` summary (no credentials) and the existing
`POST /api/v1/admin/profiles/{id}/documents/{doc_type}/verify` endpoint. The
reviewer name is stored with the verification and shown in the checklist.
Students still cannot verify their own documents, and no certificate files are
uploaded. Full suite: 113 tests passing; ruff, TypeScript and production build
clean.

## Targeted scholarship checklists (2026-11-22)

At http://localhost:3000/checklists a student can choose a scholarship and a
saved profile to see only the documents suggested by that scheme's published
rules. `GET /api/v1/scholarships/{slug}/checklist?profile_id=...` maps rule
fields to document codes, reuses the student's existing claims and verification
state, and remains owner-or-admin protected. Every discovery card now links to
the targeted checklist. This is guidance, not an official document list.
Full suite: 116 tests passing; ruff, TypeScript and production build clean.

## Optional email delivery (2026-11-22)

Admins can now send a stored reminder by email from
http://localhost:3000/admin/notifications and review every attempt in the
delivery log. Email is off by default (`EMAIL_PROVIDER=none`): the attempt is
still logged as `skipped`, and the private in-app reminder remains unchanged.
When Resend is configured with a verified sender, the same button sends a real
message and stores only the provider status/message ID — never the API key.

API endpoints (admin only):

- `POST /api/v1/admin/notifications/{id}/deliver`
- `GET /api/v1/admin/notifications/deliveries?limit=100`

Full suite: 121 tests passing; ruff, TypeScript and production build clean.
Live smoke confirmed `skipped` delivery logging with no provider configured.

## Combination checker (2026-11-22)

At http://localhost:3000/combinations a student can choose two or more
scholarships and see, for every pair, whether a published rule allows them to be
held together. The answer is `allowed`, `not_allowed`, or `unknown` — never
inferred from scheme names, providers or taxonomy. Eligibility status for each
scheme is shown separately using the same deterministic engine as discovery.
Rejected records are excluded, and profile ownership is enforced.

Admins can record pair rules only with an official source URL at
http://localhost:3000/admin/classifications under "Published combination rules".
API endpoints:

- `GET /api/v1/combinations?scholarship_id=...`
- `POST /api/v1/admin/combinations` (admin only)
- `POST /api/v1/combinations/check`

Full suite: 129 tests passing; ruff, TypeScript and production build clean.

## Renewal assistant (2026-11-22)

At http://localhost:3000/renewals a student can create a private renewal plan
for a scholarship whose application they marked approved or disbursed. One plan
exists per profile, scholarship and academic year. For each plan ScholarFit
re-checks the scheme's published rules against the saved profile, shows whether
each criterion is still met, needs attention or is missing information, and
suggests the documents implied by those rules. It links to the targeted
checklist and official source. A renewal stage is self-reported planning only —
it never means a renewal was filed or granted.

API endpoints (owner or admin):

- `POST /api/v1/profiles/{profile_id}/renewals`
- `GET /api/v1/profiles/{profile_id}/renewals`
- `PATCH /api/v1/profiles/{profile_id}/renewals/{renewal_id}`

Full suite: 136 tests passing; ruff, TypeScript and production build clean.

## Scholarship comparison (2026-11-22)

At http://localhost:3000/compare a student can select up to four sourced
scholarships and see their official source, verification badge, published
deadline, criteria and personal explanation side by side. The page reuses the
existing public scholarship list and the owner-protected `POST /api/v1/matches`
endpoint; it does not add a new rule source or calculate an unofficial verdict.
An empty selection and a missing profile both produce clear guidance, and a
rejected record never appears because the public list excludes it.

## Supabase database connected (2026-11-22)

The hosted database is a Supabase project in region `ap-northeast-1`
(project ref `rxgjgcvqyeerwmebbkcc`). The Supabase CLI was installed and linked.
A dedicated `scholarfit_app` database role owns the application tables; its
password exists only in host environment settings and the gitignored
`apps/api/.env`. All Alembic revisions were applied to the hosted database and
47 taxonomy categories were seeded. The six sourced records were imported and
later reviewed against their official source links; all are now
`verification_status=verified` with `verified_by`, `verified_at` and review notes.

Deployment prep added `apps/api/Dockerfile` and a root `render.yaml`. The project
was ultimately deployed entirely on Vercel: `apps/web` as a Next.js project and
`apps/api` as a FastAPI Python Function (entrypoint declared in `pyproject.toml`).
Live links: https://scholarfit-beige.vercel.app and
https://scholarfit-api.vercel.app. The API first failed its database health check
from Vercel because the direct Supabase host was unreachable; switching to the
Supabase transaction pooler host on port 6543 fixed it. `GET /api/v1/health/db`
now returns 200 from the deployed API.

A later live trial exposed a second pooler issue: pages that ran parameterised
queries (for example the public scholarships list) failed with 500 because
asyncpg prepared statements are not supported by Supavisor transaction pooling.
The engine now passes `connect_args={"statement_cache_size": 0}` instead of
putting the option in the URL string, with a regression test in
`tests/test_session_config.py`. After redeploying, all 14 web pages were
opened in a signed-in headless browser with no console errors, and the API
smoke covering auth, classifications, scholarships, admin queues, documents,
deadlines, applications, renewals, reminders, combinations and the assistant
all returned 200.

## Session checkpoint (2026-11-22)

- Latest commit: check `git log -1 --oneline` (this file is not authoritative for HEAD).
- Working tree was clean when we paused.
- Servers running at pause time:
  - Web: `cd apps/web; npm run dev` → http://localhost:3000
  - API: `cd apps/api; .\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000`
  - Docker containers: `db` (Postgres+pgvector) and `redis`, started with
    `docker compose -f infra/docker/docker-compose.yml up -d`.
- Note: background dev servers may stop when the session ends. Restart with the
  commands above if a link does not open. Do NOT pass `--host` to `npm run dev`
  (Next.js rejects it).
- Accounts are live: sign in at http://localhost:3000/login. The dev admin is
  `admin@scholarfit.dev`; its password is supplied through `ADMIN_PASSWORD`
  when running `python -m app.db.seed_users` and is never stored in docs.
- Useful links: website http://localhost:3000, sign-in
  http://localhost:3000/login, API docs http://localhost:8000/docs, DB health
  http://localhost:8000/api/v1/health/db.
- Reminder: use `apps/api\.venv\Scripts\python.exe` for pytest/ruff, not bare
  `python`. Tests require the long-lived session-scoped `TestClient` fixture.
- Suggested next slice: hosting/deployment and launch hardening. Saved
  scholarships (tracker), email delivery adapter, scholarship record
  verification, admin document review, targeted per-scholarship checklists, the
  combination checker, the renewal assistant and the comparison view are already
  implemented.
