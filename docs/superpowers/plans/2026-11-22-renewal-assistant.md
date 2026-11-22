# Renewal Assistant Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Help a student prepare renewals for scholarships they have already been awarded, using only the scheme's published rules and documents already in their ScholarFit profile.

**Architecture:** Add a per-profile, per-scholarship, per-academic-year renewal record. A deterministic service reuses the eligibility engine and targeted-document mapping to show which published criteria still appear met, need attention, or are missing information. No official renewal outcome is inferred, and no new certificate data is stored.

**Tech Stack:** FastAPI, SQLAlchemy async, Alembic, Pydantic, pytest/ruff; Next.js 16 client page with the existing typed API helper.

**Spec:** `docs/superpowers/specs/2026-11-19-classification-and-advanced-profile-design.md` plus the product requirement for a renewal assistant.

## Global Constraints

- Eligibility is rule-based; the assistant never decides an official renewal result.
- Only published rules from a sourced scholarship record are shown.
- No Aadhaar, bank details or certificate files are stored.
- All profile-scoped endpoints must verify the signed-in owner (admin may read any profile).
- Renewal records can only be created for applications the student marked `approved` or `disbursed`.
- Every response carries a disclaimer that guidance is not an official notice.

## Review Focus

- A renewal record for an `interested`/`applied` application must be rejected — tests.
- Duplicate `(profile, scholarship, academic_year)` must be rejected — tests.
- Rejected/unverified scholarship records must never silently produce official-sounding renewal advice — guarded by source rules and disclaimer.
- Another student's renewal list must not be readable — covered by existing ownership dependency plus a 401 test.
- Missing profile values must show `missing information`, not `not eligible` — covered by criteria tests.

---

### Task 1: Renewal domain, model and migration

**Files:**
- Create: `apps/api/app/domain/renewals/models.py`
- Create: `apps/api/app/domain/renewals/__init__.py`
- Modify: `apps/api/app/db/models.py`
- Create migration via Alembic

**Interfaces:**
- Produces: `RenewalStatus`, `RENEWAL_STATUS_LABELS`, `renewal_status_label()`

- [x] **Step 1: Add `RenewalStatus` enum and labels**
- [x] **Step 2: Add `RenewalRecord` table with unique `(profile_id, scholarship_id, academic_year)`**
- [x] **Step 3: Generate, fix and apply the Alembic migration; verify downgrade/upgrade**

### Task 2: Renewal API and deterministic guidance

**Files:**
- Create: `apps/api/app/schemas/renewal.py`
- Create: `apps/api/app/services/renewals.py`
- Create: `apps/api/app/api/v1/routes/renewals.py`
- Modify: `apps/api/app/main.py`
- Test: `apps/api/tests/test_renewals.py`

**Interfaces:**
- Consumes: `StudentApplication`, `ScholarshipRule`, `evaluate`, `documents_for_rules`, `get_profile_for_user`
- Produces: `POST/GET/PATCH /api/v1/profiles/{profile_id}/renewals`

- [x] **Step 1: Write failing tests first, confirm RED**
- [x] **Step 2: Implement schemas, service and routes**
- [x] **Step 3: Full pytest, ruff check and format**
- [x] **Step 4: Commit and push**

### Task 3: Renewal assistant web page

**Files:**
- Create: `apps/web/src/types/renewal.ts`
- Create: `apps/web/src/app/renewals/page.tsx`
- Modify: `apps/web/src/components/SessionBar.tsx`
- Modify: `apps/web/src/app/page.tsx`
- Modify: `docs/progress.md`

**Interfaces:**
- Consumes: existing `api.get/post/patch`, `rememberedProfileId`, typed scholarship fields
- Produces: `/renewals` page linked from navigation and home

- [x] **Step 1: Read the relevant Next.js docs as required by `apps/web/AGENTS.md`**
- [x] **Step 2: Build the client page with profile loading, renewal creation, criteria and document guidance**
- [x] **Step 3: Verify `npx tsc --noEmit` and `npm run build`**
- [x] **Step 4: Live HTTP smoke, commit and push**

## Deliberate limits

- No automatic renewal deadline calculation; the academic year is entered by the student.
- No document uploads or official status sync.
- No email is sent for renewals in this slice.
- A renewal record is a planning aid, never proof that a renewal was filed or granted.
