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

## Blocked (needs user action)

- Nothing currently.

## Next

- [ ] Scholarship database + verified seed record
- [ ] Wire rule engine into a matching API endpoint
- [ ] Readiness score, document checklist, deadlines, saved scholarships
