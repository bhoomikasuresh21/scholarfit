# Documents and Readiness Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Let a student see the documents a typical application needs, record what they have as a claim, have an admin verify it, and get an explainable ScholarFit Readiness Score.

**Architecture:** A new `student_documents` table stores claims and verification separately. A pure document catalog derives conditional requirements from the saved profile. The existing pure readiness engine computes the score; a service layer maps profile + claims into it. FastAPI routes expose the checklist, claim upsert, admin verification, and readiness calculation.

**Tech Stack:** FastAPI, SQLAlchemy async, Alembic, PostgreSQL, pytest, Next.js/TypeScript/Tailwind.

**Spec:** `docs/superpowers/specs/2026-11-19-classification-and-advanced-profile-design.md` (readiness requirements also in the original product spec).

## Global Constraints

- A student claim is never proof. Only an explicit admin verification sets `verified`.
- Readiness is a ScholarFit guidance score, never an official assessment.
- No Aadhaar numbers, bank account numbers, or uploaded certificate files are stored.
- No public list of student profiles or documents.
- Statuses and scores stay explainable: every blocker names the concrete gap.
- Follow existing patterns: async session dependency, Pydantic schemas, pure domain logic.

## Review Focus

- A document marked claimed but not verified must earn less than a verified one and must appear as a blocker.
- Conditional documents must follow the profile (caste, EWS, minority, disability, orphan, single parent, ex-servicemen).
- Un-claiming a document must clear any earlier verification instead of leaving a stale proof.
- Unknown document types must be rejected, not silently accepted into the checklist.
- Readiness must stay usable when optional advanced fields are unanswered: missing answers lower readiness but never crash the calculation.

---

### Task 1: Student document storage

**Files:**
- Modify: `apps/api/app/db/models.py`
- Create: `apps/api/alembic/versions/<rev>_add_student_documents.py`
- Test: `apps/api/tests/test_documents.py`

**Interfaces:**
- Produces: `StudentDocument` ORM model with `id`, `profile_id`, `doc_type`, `claimed_available`, `verified`, `verified_at`, `verified_by`, `notes`, timestamps; unique `(profile_id, doc_type)`.

- [x] Add `StudentDocument` model with FK `student_profiles.id` `ondelete="CASCADE"` and unique constraint `uq_student_document_profile_type`.
- [x] Generate and apply the Alembic revision; verify downgrade and upgrade.
- [x] Commit.

### Task 2: Document catalog and requirements

**Files:**
- Create: `apps/api/app/domain/documents/__init__.py`
- Create: `apps/api/app/domain/documents/catalog.py`
- Create: `apps/api/tests/test_document_catalog.py`

**Interfaces:**
- Produces: `DocumentDefinition(code, label, description)`, `DOCUMENTS` mapping, `requirements_for_profile(profile: Mapping[str, Any]) -> tuple[DocumentRequirement, ...]`, `document_label(code) -> str`, `DOCUMENT_DISCLAIMER`.

- [x] Write failing tests: base checklist always present; caste certificate for SC/ST/OBC; EWS, minority, disability, orphan, single-parent and ex-servicemen documents only when the profile says so.
- [x] Implement the catalog and conditional requirement function.
- [x] Run tests and commit.

### Task 3: Documents and readiness API

**Files:**
- Create: `apps/api/app/schemas/document.py`
- Create: `apps/api/app/schemas/readiness.py`
- Create: `apps/api/app/services/readiness.py`
- Create: `apps/api/app/api/v1/routes/documents.py`
- Create: `apps/api/app/api/v1/routes/readiness.py`
- Modify: `apps/api/app/main.py`
- Test: `apps/api/tests/test_documents.py`, `apps/api/tests/test_readiness.py`

**Interfaces:**
- Produces: `GET /api/v1/profiles/{profile_id}/documents`, `PUT /api/v1/profiles/{profile_id}/documents/{doc_type}`, `POST /api/v1/admin/profiles/{profile_id}/documents/{doc_type}/verify`, `POST /api/v1/readiness`.
- Consumes: `requirements_for_profile`, `compute_readiness`, `StudentDocument`.

- [x] Write failing API tests for checklist, claims, verification, unknown ids/types, and readiness.
- [x] Implement schemas, service and routes.
- [x] Run the full suite and ruff, then commit.

### Task 4: Readiness UI

**Files:**
- Create: `apps/web/src/app/readiness/page.tsx`
- Modify: `apps/web/src/app/page.tsx`
- Modify: `apps/web/src/app/profile/page.tsx` (link after save)
- Modify: `apps/web/src/types/scholarship.ts` or add `src/types/readiness.ts`
- Modify: `apps/web/src/lib/api.ts` only if a helper is needed

**Interfaces:**
- Consumes: the four API endpoints above.
- Produces: `/readiness?profile=<uuid>` with score, components, blockers, and checklist toggles.

- [x] Build the page with claim toggles and a calculate-readiness action.
- [x] Run `npx tsc --noEmit` and `npm run build`.
- [x] Commit and update `docs/progress.md`.
