# ScholarFit: Classification System + Advanced Eligibility Profile — Design

Date: 2026-11-19

## Intent and why

ScholarFit is an intelligence/readiness layer above scholarship portals, not a
listing site. Two upgrades are needed:

1. A flexible, multi-dimensional **Scholarship Classification System** so
   students can discover scholarships by education level, type, eligibility
   group, geography, provider, and course/field — inspired by NSP and Karnataka
   SSP but designed for ScholarFit.
2. An **Advanced Student Eligibility Profile** so students can optionally
   disclose circumstances (PwD, orphan, single-parent, only-girl-child, etc.)
   that specific schemes care about, and have those facts used by the existing
   deterministic eligibility engine.

Both must integrate into the existing app. No new project, no deletion or
replacement of working features.

## Current state (inspected 2026-11-19)

- Repo root `C:\Users\Lenovo\scholarfit`, branch `master`, clean at `4246b5e`.
- Backend `apps/api`: FastAPI, SQLAlchemy 2 async + asyncpg, Alembic, Pydantic
  v2 with `pydantic-settings`. Python venv at `apps/api/.venv`.
- `app/db/models.py` has one model: `StudentProfile` with columns `id` (Uuid,
  uuid4), `full_name`, `email` (unique, indexed), `date_of_birth`, `state`
  (default "Karnataka"), `district`, `category`, `gender`,
  `annual_family_income`, `education_level`, `graduation_year`, `created_at`,
  `updated_at`.
- `app/schemas/student.py`: `StudentProfileCreate`, `StudentProfileRead`
  (`from_attributes=True`).
- Routes: `GET /api/v1/health`, `GET /api/v1/health/db`,
  `POST /api/v1/profiles` (201; 409 duplicate email),
  `GET /api/v1/profiles/{id}` (404 if missing). `main.py` includes routers under
  `/api/v1`. No CORS; the web proxies `/api/v1/*` to port 8000.
- Domain: `eligibility/models.py` defines `RuleOperator`, `CriterionResult`,
  `EligibilityStatus` (ELIGIBLE / POSSIBLY_ELIGIBLE / NOT_ELIGIBLE /
  MISSING_INFORMATION), frozen dataclasses `EligibilityRule`,
  `CriterionEvaluation`, `EligibilityResult`. `eligibility/engine.py` exposes
  pure `evaluate(rules, profile_mapping) -> EligibilityResult`; it reads
  `profile.get(rule.field)` (no aliasing), treats `None`/blank strings as
  missing, case-insensitive string equality, numeric coercion via `float()`,
  and `EXISTS`/`NOT_EXISTS` bypass the missing short-circuit. Status precedence:
  required NOT_MATCHED → NOT_ELIGIBLE; required MISSING_INFO →
  MISSING_INFORMATION; optional NOT_MATCHED → POSSIBLY_ELIGIBLE; else ELIGIBLE.
  `readiness` is independent and must stay untouched.
- Alembic head `9372c33b079c`; `env.py` imports `from app.db import models`
  and sets the URL from `Settings`. Test DB `scholarfit_test`; tests use one
  session-scoped `TestClient` portal (an asyncpg pool cannot be reused across
  event loops). 20 tests pass.
- Web: Next.js 16.4, React 19, Tailwind 4, TypeScript strict. Pages: `/`,
  `/profile`. No shared components, API client, or types. `AGENTS.md` requires
  reading `node_modules/next/dist/docs/` before writing UI code.
- Architecture rules: no fabricated scholarship records — every record needs
  verification metadata + official source URL; no Aadhaar/bank data by default;
  no state hard-coded into the model; eligibility must stay deterministic and
  explainable.

## Goals

- Students can filter scholarships by multiple classification dimensions.
- Categories are structured, deduplicated, and manageable by an admin.
- One scholarship may carry many categories, including multiple per dimension.
- Classification never determines eligibility; only published rules do.
- Advanced profile fields are optional, conditional in the UI, and usable by
  the engine through a DB→mapping bridge.
- All existing fields, endpoints, tests, and UI continue to work.

## Non-goals / anti-goals

- No duplicate or fabricated scholarship records. No seed data without a real
  official URL and verification metadata.
- No storing certificates, medical documents, Aadhaar, or bank details.
- No public endpoint exposing student profiles.
- No LLM deciding eligibility.
- No rewriting the existing profile form or engines.

## Design decisions

### 1. Normalized taxonomy (one table, six dimensions)

`classification_categories`:
- `id` UUID PK
- `dimension` VARCHAR(50) NOT NULL — one of the six dimension keys below
- `code` VARCHAR(80) NOT NULL — stable machine key, e.g. `post_matric`
- `label` VARCHAR(150) NOT NULL — display text, e.g. "Post-Matric"
- `description` TEXT nullable — "why this category exists"
- `sort_order` INTEGER NOT NULL DEFAULT 0
- `is_active` BOOLEAN NOT NULL DEFAULT True
- `created_at`, `updated_at` timestamptz
- **Unique constraint** `(dimension, code)` — prevents duplicate categories.

Dimension keys and seed values (taxonomy supplied by the product owner, not
invented scholarship data):

| dimension | codes / labels |
|---|---|
| `education_level` | pre_matric, post_matric, diploma, iti_vocational, undergraduate, postgraduate, phd_research |
| `scholarship_type` | merit_based, means_based, merit_cum_means, welfare_based, fee_reimbursement, incentive, fellowship, financial_assistance |
| `student_group` | sc, st, obc_backward_classes, minority, ews, pwd, girl_students, orphan_students, single_parent_family, other_scheme_specific |
| `geographic_coverage` | karnataka_state, other_state, all_india, district_specific |
| `provider` | karnataka_government, central_government, aicte, ugc, universities, private_organizations, corporate, foundations |
| `course_field` | engineering, computer_science, medical, management, arts, science, commerce, agriculture, law, other |

`scholarship_classifications`:
- `scholarship_id` UUID FK → scholarships.id (ON DELETE CASCADE)
- `category_id` UUID FK → classification_categories.id (ON DELETE CASCADE)
- `created_at` timestamptz
- Composite PK `(scholarship_id, category_id)` — prevents duplicate links; a
  scholarship can hold many categories, including several from one dimension.

### 2. Scholarship record + published rules

`scholarships`:
- `id` UUID PK, `title`, `slug` UNIQUE, `description` (nullable)
- `official_url` TEXT NOT NULL — mandatory official source
- `source_name` VARCHAR(200) NOT NULL — e.g. "Karnataka SSP"
- `source_reference` VARCHAR(200) nullable — scheme code on the source portal
- `verification_status` VARCHAR(30) NOT NULL DEFAULT 'unverified'
  (`unverified` | `verified`)
- `verified_at`, `verified_by`, `verification_notes` nullable
- `created_at`, `updated_at`

`scholarship_rules`:
- `id` UUID PK, `scholarship_id` FK (CASCADE), `field` VARCHAR(100),
  `operator` VARCHAR(40) (values of `RuleOperator`), `value_json` JSONB nullable,
  `required` BOOLEAN DEFAULT True, `source` TEXT nullable (published citation),
  `created_at`
- These map 1:1 to `EligibilityRule(field, operator, value, required, source)`
  at the engine boundary. They are the ONLY input to eligibility decisions.

**No scholarship records are seeded.** The taxonomy is seeded (product-owner
values). Scholarships must be added through the admin API with an official URL;
verification metadata is required on the record and defaults to `unverified`.
This honours "never fabricate scholarship records".

### 3. Advanced profile — additive only

New nullable columns on the existing `student_profiles` table (all optional,
`default=None`, no changes to existing columns):

- Basic: `domicile_state` (state/domicile distinction)
- Education: `course`, `branch`, `academic_year`, `institution`, `marks_cgpa`
- Financial: `income_certificate_available` (bool nullable),
  `parent_guardian_occupation`
- Social: `minority_status`, `ews_status`, `pwd_status`, `disability_category`,
  `disability_percentage` (int nullable, 0-100)
- Family (distinct fields, never merged): `is_orphan`, `is_single_parent`,
  `single_parent_situation`, `is_single_child`, `is_only_girl_child`,
  `parent_widowed`, `parent_divorced_separated`, `ex_servicemen_family`,
  `parent_occupation_eligibility`, `special_circumstances` (text)
- `income_certificate_available` is a claim flag, not a stored document.

All sensitive fields are optional and explained in the UI ("why we ask"). The
existing `category`, `gender`, `annual_family_income`, `state`, `district`,
`education_level`, `graduation_year` fields remain unchanged.

`PATCH /api/v1/profiles/{id}` accepts a partial update schema where every
advanced field is optional; it never deletes existing values unless explicitly
sent as `null` (handled by explicit field presence). `GET` returns the extended
read schema. No list/all-profiles endpoint is added.

### 4. Engine bridge and matching

New `app/services/matching.py`:
- `profile_to_mapping(profile) -> dict[str, Any]` — uses
  `StudentProfileRead.model_validate(profile).model_dump(mode="json")` so field
  names exactly match rule `field` values.
- `rules_from_records(rows) -> tuple[EligibilityRule, ...]` — converts DB rule
  rows to the existing frozen dataclass.
- `match_scholarships(db, profile_id, category_filters) -> ...` — loads the
  profile, builds the mapping, loads scholarship rules per candidate, calls
  the existing pure `evaluate(...)`, and returns status + criteria explanations.
- Category filters are applied to the **candidate list only**; they never alter
  the evaluation result.

`POST /api/v1/matches` body: `{"profile_id": UUID, "filters": {...}}` returns
each candidate with status, matched/missing/not-matched field names, and
criteria reasons. If a scholarship has no rules, status is
`MISSING_INFORMATION` with a clear explanation ("no published rules recorded").

### 5. API surface

- `GET /api/v1/classifications?dimension=...` → list active categories
- `POST /api/v1/admin/classifications` → create (409 on duplicate dimension+code)
- `POST /api/v1/admin/classifications/{id}/deactivate`
- `POST /api/v1/admin/scholarships` → create with categories + rules (409 on
  duplicate slug/official URL)
- `GET /api/v1/scholarships?education_level=&scholarship_type=&student_group=&geographic_coverage=&provider=&course_field=&q=`
  → filter by category codes (AND across dimensions; OR within a dimension)
- `GET /api/v1/scholarships/{slug}` → detail with categories + rules metadata
- `PATCH /api/v1/profiles/{id}` → advanced profile update
- `POST /api/v1/matches` → explainable eligibility results

Admin endpoints are grouped under `/admin` for future auth. No authentication
system exists yet; this design does not pretend one exists. A note is added to
docs that admin endpoints must be protected before public deployment.

### 6. UI

- Reuse the existing Tailwind slate/emerald style. Add small shared pieces only
  where repeated: `src/lib/api.ts` (typed fetch helpers for existing endpoints)
  and `src/types/scholarship.ts` / `src/types/profile.ts` — introduced
  incrementally, without rewriting `/profile`.
- `/scholarships` — discovery page: filter sidebar with six dimensions,
  multi-select checkboxes, search box, result cards showing title, source,
  verification status, category chips, official link, and match status when a
  profile is selected.
- `/profile` — keep the existing form and fields; extend it into collapsible
  sections (Basic, Education, Financial, Social, Disability, Family,
  Additional) with conditional questions: disability fields only when
  `pwd_status` is true; single-parent situation only when `is_single_parent`;
  single-child and only-girl-child kept as separate questions; orphan details
  only when `is_orphan`. Each section shows a short "why we ask" note. Save via
  existing POST plus PATCH for updates; show a progress indicator.
- `/admin/classifications` — simple admin page to list/add/deactivate
  categories and add scholarship records. Marked as admin-only in docs.

## Constraints and risks

- `StudentProfile(**payload.model_dump())` in `create_profile` means every new
  create-schema field must have a same-named column, and every read-schema field
  must exist on the model. Keep names identical across the three layers.
- `env.py` imports only `app.db.models`; keep all new ORM models importable from
  that module (or add imports to `env.py` when splitting).
- Next.js 16 `AGENTS.md`: read the installed docs before UI code; `next dev`
  rejects `--host`; the rewrite proxy must stay.
- Tests must use the shared session-scoped `TestClient`; never instantiate one
  per request.
- Never seed scholarship records without a verified official URL.

## What is left to the builder

The implementation plan in
`docs/superpowers/plans/2026-11-19-classification-and-advanced-profile.md`
contains the incremental tasks, exact interfaces, and verification commands.
