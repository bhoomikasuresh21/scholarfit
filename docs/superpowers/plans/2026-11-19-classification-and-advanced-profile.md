# Classification System + Advanced Eligibility Profile — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a multi-dimensional scholarship classification/filter system and an optional advanced eligibility profile to the existing ScholarFit app, using the existing pure rule engine, without breaking current features.

**Architecture:** Add normalized taxonomy/link tables and scholarship/rule tables to the existing SQLAlchemy model module and a new Alembic revision; extend `StudentProfile` additively; add a DB→engine bridge in a new `services/` package; expose filter and match APIs under the existing `/api/v1` router; extend the existing Next.js pages with filters and conditional profile sections behind the existing rewrite proxy.

**Tech Stack:** FastAPI, SQLAlchemy 2 async + asyncpg, Alembic, Pydantic v2, pytest, Next.js 16 / React 19 / Tailwind 4 / TypeScript strict.

**Spec:** `docs/superpowers/specs/2026-11-19-classification-and-advanced-profile-design.md`

## Global Constraints

- Do not create a new project; do not delete or rewrite existing working features.
- Preserve every existing `StudentProfile` field, endpoint, UI field, and all 20 existing tests.
- New profile fields: nullable, `default=None`, optional; distinct fields for single-child, only-girl-child, single-parent.
- Never seed, invent, or fabricate scholarship records. Seed only the taxonomy values listed in the spec. Every scholarship row requires `official_url` and verification metadata.
- Classification filters affect discovery only. Eligibility = `evaluate(rules, profile_mapping)` only. No category may decide eligibility.
- No Aadhaar, bank, or certificate storage; no public profile listing endpoint; sensitive profile fields optional with "why we ask" copy.
- Keep all new ORM models importable from `app.db.models` so `alembic/env.py` autogenerate sees them.
- Use `apps/api/.venv/Scripts/python.exe` for pytest/ruff; bare `python` lacks the deps.
- Next.js 16: read `node_modules/next/dist/docs/` before UI code; do not pass `--host` to `npm run dev`.
- Tests share ONE session-scoped `TestClient` portal (fixture in `tests/conftest.py`).

## Review Focus

- A category filter (e.g. `student_group=pwd`) must never flip an eligibility result; the engine consumes only `scholarship_rules`. Test: matching a rule-matching profile with and without filters yields the same status.
- Duplicate category `(dimension, code)` and duplicate scholarship `slug` must return 409, not create duplicate rows. Test: admin create twice.
- Existing profile creation with the original payload (no advanced fields) must still return 201 and unchanged JSON shape plus new `null` fields. Test: existing `test_profiles.py` unchanged.
- PwD/orphan/single-parent/only-girl-child rules must evaluate those exact fields; missing values must produce `MISSING_INFORMATION`, never `ELIGIBLE`. Test: matching matrix.
- Sensitive fields must not appear in any public/new listing response; `GET /profiles/{id}` alone still returns them to the owner-by-UUID only. Test: scholarship list response contains no profile data.

For each line above, the owning task's tests pin the behavior as noted.

---

### Task 1: Classification and scholarship database layer

**Files:**
- Modify: `apps/api/app/db/models.py`
- Create: `apps/api/app/db/seed_taxonomy.py`
- Test: `apps/api/tests/test_models.py`

**Interfaces:**
- Consumes: `app.db.base.Base`, existing `StudentProfile` patterns.
- Produces: `ClassificationCategory`, `ScholarshipClassification`, `Scholarship`, `ScholarshipRule` ORM classes; `seed_taxonomy()` callable.

- [x] **Step 1: Write failing tests** for table names, unique constraints, and that `Base.metadata` contains the four new tables plus `student_profiles`. Run pytest, confirm failure.
- [x] **Step 2: Add the four ORM classes** to `app/db/models.py` exactly as specified in the design (UUID PKs, FK cascades, composite PK on the link table, unique on `(dimension, code)` and `slug`, verification fields on `Scholarship`).
- [x] **Step 3: Add `seed_taxonomy()`** that inserts the six dimensions' categories idempotently (`INSERT ... ON CONFLICT DO NOTHING` via `select`/`exists` check in async session). Taxonomy values only — no scholarship rows.
- [x] **Step 4: Run tests; confirm pass and all 20 existing tests still pass.**
- [x] **Step 5: Generate and apply the Alembic revision** with `alembic revision --autogenerate -m "add classification and scholarships"` then `alembic upgrade head`. Verify `alembic current` is at new head. Hand-edit the revision to modern typing if needed (match existing revisions).
- [x] **Step 6: Run seed script against dev DB; verify 47 categories inserted and none duplicated on a second run.**
- [x] **Step 7: Commit.**

---

### Task 2: Classification and scholarship API

**Files:**
- Create: `apps/api/app/schemas/classification.py`, `apps/api/app/schemas/scholarship.py`
- Create: `apps/api/app/api/v1/routes/classifications.py`, `apps/api/app/api/v1/routes/scholarships.py`
- Modify: `apps/api/app/main.py`
- Test: `apps/api/tests/test_scholarships.py`

**Interfaces:**
- Consumes: Task 1 ORM models, `get_db`, `DbSession` pattern from `profiles.py`.
- Produces: `GET /api/v1/classifications`, `GET /api/v1/scholarships`, `GET /api/v1/scholarships/{slug}`, `POST /api/v1/admin/classifications`, `POST /api/v1/admin/scholarships`, and deactivate endpoint.

- [x] **Step 1: Write failing tests** (taxonomy list, filter semantics AND-across-dimensions / OR-within-dimension, duplicate 409s, detail response shape, no profile data in responses). Confirm failures.
- [x] **Step 2: Add Pydantic schemas** with `ConfigDict(from_attributes=True)` for reads and validation mirroring `student.py`.
- [x] **Step 3: Implement routes.** List endpoints accept query params for six dimensions by code; `q` searches title/description case-insensitively. Admin create endpoints enforce uniqueness via `IntegrityError` → 409 and require `official_url` + `source_name`.
- [x] **Step 4: Include routers in `main.py`; run tests until green, including the existing 20.**
- [x] **Step 5: ruff check + format check; commit.**

---

### Task 3: Advanced Student Eligibility Profile (additive)

**Files:**
- Modify: `apps/api/app/db/models.py` (add columns to `StudentProfile`)
- Modify: `apps/api/app/schemas/student.py` (extend Create/Read, add `StudentProfileUpdate`)
- Modify: `apps/api/app/api/v1/routes/profiles.py` (add PATCH)
- Test: `apps/api/tests/test_advanced_profile.py`

**Interfaces:**
- Consumes: existing profile model/route; every new field name identical in ORM, Create, Read, Update.
- Produces: `PATCH /api/v1/profiles/{id}` returning extended `StudentProfileRead`; extended POST/GET.

- [x] **Step 1: Write failing tests**: create with original payload only; create with advanced fields; PATCH subset leaves other fields intact; PATCH unknown id → 404; validation (disability percentage 0-100); no public list endpoint exists. Confirm failures.
- [x] **Step 2: Add nullable columns** to `StudentProfile` (names from spec section 3). Do not touch existing columns.
- [x] **Step 3: Extend schemas** with optional fields and a partial update model (`model_dump(exclude_unset=True)`), keeping all original fields/defaults.
- [x] **Step 4: Add PATCH route** using `setattr` for supplied fields, `IntegrityError` → 409, 404 when missing.
- [x] **Step 5: Generate/apply Alembic revision** with one `op.add_column` per new field; verify upgrade + downgrade on test DB.
- [x] **Step 6: Run full suite (existing tests must be untouched and passing), ruff, commit.**

---

### Task 4: Engine bridge and matching API

**Files:**
- Create: `apps/api/app/services/__init__.py`, `apps/api/app/services/matching.py`
- Create: `apps/api/app/schemas/match.py`
- Create: `apps/api/app/api/v1/routes/matches.py`
- Modify: `apps/api/app/main.py`
- Test: `apps/api/tests/test_matching.py`

**Interfaces:**
- Consumes: `evaluate`, `EligibilityRule` from `app.domain.eligibility`; ORM models from Task 1/3.
- Produces: `profile_to_mapping(profile) -> dict[str, Any]`, `rules_from_records(rows) -> tuple[EligibilityRule, ...]`, `POST /api/v1/matches`.

- [x] **Step 1: Write the seven failing scenario tests** (no circumstances; PwD; orphan; single-parent; only-girl-child; multiple circumstances; missing info) asserting exact statuses from the engine. Also a filter-neutrality test and a no-rules test. Confirm failures.
- [x] **Step 2: Implement the bridge** in `services/matching.py`; use `StudentProfileRead.model_validate(profile).model_dump(mode="json")`; decode `value_json`; map `operator` string to `RuleOperator`.
- [x] **Step 3: Implement route**: load profile (404), build mapping, load candidate scholarships (filtered by category codes only), evaluate each, return `status` + criteria reasons + matched/missing/not-matched field names.
- [x] **Step 4: Run tests until green; full suite; ruff; commit.**

---

### Task 5: Web UI — discovery, filters, advanced profile, admin

**Files:**
- Create: `apps/web/src/lib/api.ts`, `apps/web/src/types/{scholarship,profile}.ts`
- Create: `apps/web/src/app/scholarships/page.tsx`
- Create: `apps/web/src/app/admin/classifications/page.tsx`
- Modify: `apps/web/src/app/profile/page.tsx`, `apps/web/src/app/page.tsx`
- Verify: `npx tsc --noEmit`, live HTTP checks

**Interfaces:**
- Consumes: Task 2/3/4 endpoints via existing `/api/v1` rewrite.
- Produces: filterable discovery page, sectioned advanced profile form, basic admin page.

- [ ] **Step 1: Read the relevant Next.js 16 docs** in `node_modules/next/dist/docs/` (client components, client-side fetching, forms) before writing code.
- [ ] **Step 2: Add shared types + typed fetch helpers**; do not rewrite the existing profile page wholesale.
- [ ] **Step 3: Build `/scholarships`** with six-dimension multi-select filters, search, result cards, verification badge, official link, and match status when a profile ID is supplied.
- [ ] **Step 4: Extend `/profile`** into seven sections with progress indicator and conditional questions (PwD→disability fields; orphan→orphan details; single-parent→situation; single-child and only-girl-child as separate questions). Save via existing POST, update via PATCH; all new fields optional with "why we ask" copy.
- [ ] **Step 5: Build `/admin/classifications`** list/add/deactivate + scholarship add form. Document that auth is required before public deployment.
- [ ] **Step 6: Link new pages from home; run `tsc --noEmit`; verify each route and API proxy returns 200; commit.**

## Execution order and checkpoints

Tasks 1→2→3→4→5. After each task: run `pytest` + `ruff check .` (backend) or `tsc --noEmit` + live HTTP (web), then commit. Never move on with a red suite. Update `docs/progress.md` after each committed slice.

## Final verification

- `cd apps/api; .\.venv\Scripts\python.exe -m pytest -q` — all tests (20 existing + new) pass.
- `.\.venv\Scripts\python.exe -m ruff check .` — clean.
- `cd apps/web; npx tsc --noEmit` — clean; `npm run build` — success.
- Live: GET `/api/v1/classifications`, `/api/v1/scholarships`, `/scholarships`, `/admin/classifications`, `/profile` all 200; POST `/matches` returns explainable statuses.
- `git status --short` clean at the end of each task.
