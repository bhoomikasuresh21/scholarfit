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

## Blocked (needs user action)

- Nothing currently.

## Next

- [x] Task 4: engine bridge + `POST /api/v1/matches` (seven scenario tests)
- [x] Task 5: web UI — discovery filters, advanced profile sections, admin
- [ ] Verified scholarship records with official URLs (none seeded yet; add
      through admin with verification metadata, or import a verified dataset)
- [x] Application tracker: self-reported stages, private notes, official links
- [x] Deadline intelligence: published dates, due-soon states, profile deadline list
- [ ] Reminders and saved scholarships
- [ ] Readiness integration on scholarship cards (targeted checklist per scheme)
- [ ] Admin authentication before any public deployment

## Session checkpoint (2026-11-18)

- Latest commit: check `git log -1 --oneline` (this file is not authoritative for HEAD).
- Working tree was clean when we paused.
- Servers running at pause time:
  - Web: `cd apps/web; npm run dev` → http://localhost:3000
  - API: `cd apps/api; .\.venv\Scripts\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8000`
  - Docker containers: `db` (Postgres+pgvector) and `redis`, started with
    `docker compose -f infra/docker/docker-compose.yml up -d`.
- Note: background dev servers may stop when the session ends. Restart with the
  commands above if a link does not open. Do NOT pass `--host` to `npm run dev`
  (Next.js rejects it).
- Useful links: website http://localhost:3000/profile, API docs
  http://localhost:8000/docs, DB health http://localhost:8000/api/v1/health/db.
- Reminder: use `apps/api\.venv\Scripts\python.exe` for pytest/ruff, not bare
  `python`. Tests require the long-lived session-scoped `TestClient` fixture.
- Suggested next slice: verified scholarship/scheme records with official URLs,
  then the "Find Matches" API that feeds profile data to the pure rule engine.
