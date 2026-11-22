# Targeted Scholarship Checklists Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show a student only the documents suggested by one scholarship's published rules, using their existing claims and verification status.

**Architecture:** A pure mapper turns rule field names into document codes. A scholarship-scoped API endpoint checks profile ownership, loads the record's rules, and reuses the existing checklist builder with derived requirements. A client page lets the student pick a scholarship and see the result, linked from each discovery card.

**Tech Stack:** FastAPI, SQLAlchemy asyncpg, Pydantic, pytest, Next.js 16 App Router, TypeScript, Tailwind.

**Spec:** Original product requirement for targeted application preparation plus the rule that a document claim is not proof.

## Global Constraints

- Document mapping is guidance only; never an official checklist.
- Eligibility rules never depend on documents, and documents never decide eligibility.
- No Aadhaar, bank numbers, or certificate files are stored.
- The endpoint requires authentication and owner-or-admin profile access.
- Rejected scholarship records stay hidden.

## Review Focus

- A rule mentioning a bank field must not produce a bank-account document.
- A claimed document must not appear verified.
- An unknown scholarship must return 404.
- An anonymous request must be rejected.

---

### Task 1: Rule-to-document mapping and API

**Files:**
- Modify: `apps/api/app/domain/documents/catalog.py`
- Modify: `apps/api/app/domain/documents/__init__.py`
- Modify: `apps/api/app/services/readiness.py`
- Modify: `apps/api/app/schemas/document.py`
- Modify: `apps/api/app/api/v1/routes/scholarships.py`
- Test: `apps/api/tests/test_targeted_checklist.py`

- [x] **Step 1: Write failing tests** — mapping, targeted checklist via API, unknown record, anonymous rejection.
- [x] **Step 2: Run tests and verify they fail**.
- [x] **Step 3: Implement the pure mapper and optional requirements in `build_checklist`**.
- [x] **Step 4: Add `GET /api/v1/scholarships/{slug}/checklist?profile_id=...`**.
- [x] **Step 5: Run full backend tests and ruff**.

### Task 2: Web checklist page

**Files:**
- Create: `apps/web/src/types/targeted.ts`
- Create: `apps/web/src/app/checklists/page.tsx`
- Modify: `apps/web/src/app/scholarships/page.tsx`
- Modify: `apps/web/src/components/SessionBar.tsx`

- [x] **Step 1: Add the typed API model**.
- [x] **Step 2: Build the selector and checklist result page**.
- [x] **Step 3: Link from scholarship cards and navigation**.
- [x] **Step 4: Verify with `tsc --noEmit` and `npm run build`**.

## Deliberate Limits

- The mapping is based on rule field names, not parsed rule values, so `category` suggests both caste and EWS certificates.
- No automatic email about missing documents.
- No file upload.
