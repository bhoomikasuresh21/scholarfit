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

## Blocked (needs user action)

- [ ] **Install Docker Desktop** — requires administrator rights; must be done by
      the user. Confirmed missing on 2026-11-18.

## Next

- [ ] PostgreSQL + pgvector integration (after Docker is installed)
- [ ] Alembic initial migration; health endpoint reports DB connectivity
- [ ] Student profile model + API (first product feature backed by the DB)
- [ ] Scholarship database + verified seed record
- [ ] Wire rule engine into a matching API endpoint
- [ ] Readiness score, document checklist, deadlines, saved scholarships
