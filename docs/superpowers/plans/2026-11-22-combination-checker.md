# Combination Checker Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let a student check whether two or more scholarships can be held together, using only published combination rules with an official source.

**Architecture:** Add a `ScholarshipCombination` table storing an explicit allowed/not-allowed pair rule plus its published source. An admin-only endpoint records pair rules from official sources; a public read endpoint exposes them. A profile-owned check endpoint combines the existing deterministic match results with those rules and returns `allowed`, `not_allowed`, or `unknown` per pair, never guessing when a rule is missing.

**Tech Stack:** FastAPI, SQLAlchemy asyncpg, Alembic, Pydantic, Next.js 16 client component.

**Spec:** `docs/superpowers/specs/2026-11-19-classification-and-advanced-profile-design.md` plus the original product requirement for a combination checker using published rules only.

## Global Constraints

- Eligibility remains rule-based; the LLM never decides eligibility or combinability.
- Four eligibility statuses remain `eligible`, `possibly_eligible`, `not_eligible`, `missing_information`.
- Every combination rule needs an official source URL; no fabricated rules.
- Unknown means unknown — never infer combinability from category or provider names.
- Profile-scoped endpoints require authentication and ownership; admin endpoints require the admin role.
- No Aadhaar, bank or certificate files are stored.

## Review Focus

- A rejected scholarship must not appear in combination checks.
- A pair with no published rule returns `unknown`, not `allowed`.
- A not-eligible scholarship in a pair is surfaced clearly, while combinability still comes only from the rule.
- Foreign or missing profile IDs must return the same 404.
- Duplicate pair rules (either order) must be rejected.

---

### Task 1: Combination rule storage and API

**Files:**
- Modify: `apps/api/app/db/models.py`
- Create: `apps/api/app/schemas/combination.py`
- Create: `apps/api/app/api/v1/routes/combinations.py`
- Modify: `apps/api/app/main.py`
- Test: `apps/api/tests/test_combinations.py`

- [x] **Step 1: Write failing tests** for admin create with official source, duplicate pair 409, non-official source 422, public list, student 403.
- [x] **Step 2: Run them and confirm RED.**
- [x] **Step 3: Add `ScholarshipCombination` model** with canonical pair ordering, unique constraint, allowed flag, notes, source.
- [x] **Step 4: Generate and apply an Alembic revision.**
- [x] **Step 5: Implement schemas and routes** (admin POST, public GET).
- [x] **Step 6: Run tests and ruff, then commit.**

### Task 2: Profile combination check

**Files:**
- Create: `apps/api/app/services/combinations.py`
- Modify: `apps/api/app/schemas/combination.py`
- Modify: `apps/api/app/api/v1/routes/combinations.py`
- Test: `apps/api/tests/test_combinations.py`

- [x] **Step 1: Write failing tests** for allowed pair, not-allowed pair, missing rule unknown, rejected scholarship excluded, ownership 404.
- [x] **Step 2: Run them and confirm RED.**
- [x] **Step 3: Implement `check_combinations`** reusing `match_scholarships` and explicit pair rules only.
- [x] **Step 4: Run tests and ruff, then commit.**

### Task 3: Combination checker UI

**Files:**
- Create: `apps/web/src/types/combination.ts`
- Create: `apps/web/src/app/combinations/page.tsx`
- Modify: `apps/web/src/components/SessionBar.tsx`
- Modify: `apps/web/src/app/page.tsx`
- Modify: `docs/progress.md`

- [x] **Step 1: Add types and a client page** with profile ID, multi-select, pair results, official source links, disclaimers.
- [x] **Step 2: Add nav and home card.**
- [x] **Step 3: Run tsc/build and commit.**

## Deliberate limits

- Only pair rules are stored; three-way combinations are reported as the set of their pair results.
- No email, no automatic refresh, and no inference from scheme names or categories.
- No automatic seeding of combination rules; the owner or admin must add published rules.
