# ScholarFit Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Establish a version-controlled, runnable monorepo foundation for ScholarFit with a tested FastAPI health endpoint and local infrastructure definitions.

**Architecture:** Monorepo with two deployable apps (`apps/api`, `apps/web`) plus `infra/docker` and `docs`. The first slice is database-independent so it runs before Docker is installed; PostgreSQL/pgvector integration follows as a separate task.

**Tech Stack:** Python 3.11+, FastAPI, Pydantic Settings, pytest + httpx; Docker Compose (pgvector/pgvector, Redis, MinIO); Next.js planned next.

**Spec:** `docs/architecture.md`

## Global Constraints

- Never commit secrets. `.env` is ignored; only `.env.example` is tracked.
- Eligibility must remain a pure, deterministic rule engine (later tasks).
- No scholarship data may be fabricated; verification metadata is mandatory.
- Each task ends with runnable, tested software.
- Python requires-python floor: `>=3.11`.

## Review Focus

- **PowerShell execution policy blocks `npm.ps1`/venv activation** — fix with `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`; documented.
- **Python 3.14 may lack dependency wheels** — fall back to Python 3.12 if install fails.
- **Health endpoint must work without a database** in this slice — test asserts only `{"status":"ok"}`.
- **Docker Desktop requires admin** — user installs it; not assumed present.
- **Dev credentials in compose file** — development-only, never reused in production.

---

### Task 1: Runnable backend foundation

**Files:**
- Create: `.gitignore`, `.env.example`, `README.md`
- Create: `docs/architecture.md`, `docs/setup.md`, `docs/progress.md`
- Create: `apps/api/pyproject.toml`, `apps/api/.env.example`
- Create: `apps/api/app/__init__.py`, `apps/api/app/main.py`
- Create: `apps/api/app/core/__init__.py`, `apps/api/app/core/config.py`
- Create: `apps/api/app/api/__init__.py`, `apps/api/app/api/v1/__init__.py`, `apps/api/app/api/v1/routes/__init__.py`
- Create: `apps/api/app/api/v1/routes/health.py`
- Create: `apps/api/tests/test_health.py`
- Create: `infra/docker/docker-compose.yml`

**Interfaces:**
- Produces: `app.main:app` (FastAPI application) with route `GET /api/v1/health` returning `{"status": "ok"}`.

- [x] **Step 1: Create foundation files** (done in this session)
- [x] **Step 2: Install dependencies into a venv** (done in this session)
- [x] **Step 3: Run `pytest` and confirm 1 passed** (done in this session)
- [x] **Step 4: Initialize Git and commit** (done in this session)

### Task 2: Database integration (blocked on Docker Desktop)

**Files:**
- Modify: `apps/api/pyproject.toml` (add SQLAlchemy, asyncpg, alembic)
- Create: `apps/api/app/db/base.py`, `apps/api/app/db/session.py`
- Modify: `apps/api/app/core/config.py` (add `DATABASE_URL`)
- Modify: `apps/api/app/api/v1/routes/health.py` (report DB connectivity)
- Create: `apps/api/alembic.ini`, `apps/api/alembic/env.py`, `apps/api/alembic/script.py.mako`
- Test: `apps/api/tests/test_health.py` (update assertions)

**Interfaces:**
- Consumes: `app.main:app` from Task 1.
- Produces: `get_db()` async session dependency; Alembic migration baseline.

- [ ] **Step 1: User installs Docker Desktop**
- [ ] **Step 2: Start infrastructure** — `docker compose -f infra/docker/docker-compose.yml up -d`
- [ ] **Step 3: Add deps, DB session, config**
- [ ] **Step 4: Alembic initial revision + `alembic upgrade head`**
- [ ] **Step 5: Update + run health test; verify DB connectivity**
- [ ] **Step 6: Commit**

### Task 3: Next.js web skeleton

- [x] Create `apps/web` with Next.js 15 + TypeScript + Tailwind v4
- [x] Landing page with tagline and API health link
- [x] Verify with `npm run build` (compiled successfully), then commit

### Task 4: Pure eligibility rule engine (done ahead of DB work)

**Files:**
- Create: `apps/api/app/domain/__init__.py`
- Create: `apps/api/app/domain/eligibility/__init__.py`
- Create: `apps/api/app/domain/eligibility/models.py`
- Create: `apps/api/app/domain/eligibility/engine.py`
- Test: `apps/api/tests/test_eligibility_engine.py`

**Interfaces:**
- Produces: `evaluate(rules: Iterable[EligibilityRule], profile: Mapping[str, Any]) -> EligibilityResult` with explainable per-criterion reasons; statuses `ELIGIBLE`, `POSSIBLY_ELIGIBLE`, `NOT_ELIGIBLE`, `MISSING_INFORMATION`.

- [x] Write 7 failing tests (red)
- [x] Implement models + engine
- [x] Run full suite: 8 passed
- [x] Commit

> Note: This pure module has no DB/HTTP dependency, so it was completed while
> Task 2 waits on the user-owned Docker Desktop installation.
