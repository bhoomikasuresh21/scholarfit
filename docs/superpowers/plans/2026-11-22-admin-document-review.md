# Admin Document Review Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give administrators a private way to find student profiles and verify documents that students have claimed.

**Architecture:** Reuse the existing admin-only verification endpoint and add an admin-only profile summary list. A new client page loads profiles, fetches each profile's checklist with the existing endpoint, and calls the existing verify endpoint with a reviewer name. Students never gain self-verification or a public profile list.

**Tech Stack:** FastAPI, SQLAlchemy asyncpg, Pydantic, pytest, Next.js 16 App Router, TypeScript, Tailwind.

**Spec:** `docs/superpowers/specs/2026-11-19-classification-and-advanced-profile-design.md` plus the original rule that a document claim is not proof.

## Global Constraints

- Verification remains admin-only.
- Students can claim or withdraw documents; they cannot verify them.
- No certificate files, Aadhaar numbers, or bank details are stored.
- Profile-scoped reads remain owner-or-admin only.
- Every verification is recorded in the audit log and stores the reviewer name.

## Review Focus

- A student must not be able to list profiles (`403`).
- The profile summary must not contain credentials.
- Verification must require a claimed document (`409` if not).
- The reviewer name must be stored and displayed.

---

### Task 1: Admin profile summaries

**Files:**
- Create: `apps/api/app/schemas/admin.py`
- Modify: `apps/api/app/api/v1/routes/documents.py`
- Test: `apps/api/tests/test_admin_profiles.py`

- [x] **Step 1: Write failing tests** — admin can list profiles and sees no credentials; student gets 403.
- [x] **Step 2: Run tests and verify they fail** — 404 `GET /api/v1/admin/profiles`.
- [x] **Step 3: Add `AdminProfileSummary` and the admin-only list endpoint**.
- [x] **Step 4: Run tests and verify they pass**.
- [x] **Step 5: Run full backend suite and ruff**.

### Task 2: Admin document review page

**Files:**
- Create: `apps/web/src/types/admin.ts`
- Create: `apps/web/src/app/admin/documents/page.tsx`
- Modify: `apps/web/src/components/SessionBar.tsx`

- [x] **Step 1: Read the Next.js client-component and data-fetching docs**.
- [x] **Step 2: Add typed admin profile model**.
- [x] **Step 3: Build the review page using existing checklist and verify endpoints**.
- [x] **Step 4: Add an admin-only navigation link**.
- [x] **Step 5: Verify with `tsc --noEmit` and `npm run build`**.

## Deliberate Limits

- No email notification when a document is verified.
- No document upload or file preview.
- No bulk verification.
- The profile list is capped at 200 most-recent profiles.
