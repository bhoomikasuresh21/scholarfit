# Deadline Intelligence Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Store application deadlines per scholarship, explain how urgent each one is, and surface deadlines that matter to one saved profile.

**Architecture:** A pure deadline evaluator in `app/domain/deadlines` produces a status (`open`, `due_soon`, `expired`, `unknown`), days remaining and a human label from a date. Scholarships store an optional `application_deadline` and `deadline_notes`; the profile deadlines endpoint reuses the existing matching service and sorts upcoming dates. The web app shows deadline badges on discovery cards and an "Upcoming deadlines" panel on the readiness page.

**Tech Stack:** FastAPI, SQLAlchemy async, Alembic, pytest, Next.js 16 client components, Tailwind.

**Spec:** docs/superpowers/specs/2026-11-19-classification-and-advanced-profile-design.md and the product deadline requirements.

## Global Constraints

- Deadlines come only from a sourced scholarship record; never invented or inferred.
- Every deadline display says to confirm on the official portal.
- A student's acknowledgement is guidance, not proof of application.
- Do not break existing endpoints, tests or pages.

## Review Focus

- A missing deadline must not look like "open forever" — it displays as unknown.
- A deadline equal to today is still actionable, not expired.
- Timezone drift must not move a deadline by a day: dates are plain calendar dates.
- A profile with no matching scholarships must show a clear empty state, not an error.
- Past deadlines stay visible as expired so students are not silently dropped.

---

### Task 1: Pure deadline evaluator

**Files:**
- Create: `apps/api/app/domain/deadlines/__init__.py`, `models.py`, `engine.py`
- Test: `apps/api/tests/test_deadline_engine.py`

**Interfaces:**
- Produces: `DeadlineStatus`, `DeadlineInfo(deadline, status, days_remaining, label)`, `evaluate_deadline(deadline: date | None, today: date | None = None) -> DeadlineInfo`, `DUE_SOON_DAYS = 14`.

- [x] **Step 1: Write the failing tests** for unknown, today, 7 days, 14-day boundary, 15 days and past.
- [x] **Step 2: Run tests and confirm the import fails.**
- [x] **Step 3: Implement the evaluator.**
- [x] **Step 4: Run tests until green.**
- [x] **Step 5: Commit.**

### Task 2: Persist deadlines on scholarships

**Files:**
- Modify: `apps/api/app/db/models.py` (Scholarship)
- Modify: `apps/api/app/schemas/scholarship.py`
- Modify: `apps/api/app/api/v1/routes/scholarships.py` (`build_read`)
- Create: Alembic revision

- [x] **Step 1: Add nullable `application_deadline: date` and `deadline_notes: str` columns plus schema fields.**
- [x] **Step 2: Compute `deadline_status`, `days_remaining`, `deadline_label` in the public read.**
- [x] **Step 3: Generate, inspect, apply and downgrade/upgrade the migration.**
- [x] **Step 4: Extend the scholarship API test to assert the new fields.**
- [x] **Step 5: Commit.**

### Task 3: Profile deadline endpoint

**Files:**
- Create: `apps/api/app/schemas/deadline.py`, `apps/api/app/api/v1/routes/deadlines.py`
- Modify: `apps/api/app/main.py`
- Test: `apps/api/tests/test_deadline_api.py`

**Interfaces:**
- Produces: `GET /api/v1/profiles/{profile_id}/deadlines` returning `profile_id`, `entries`, `disclaimer`; entries sorted by deadline.

- [x] **Step 1: Write failing tests for ordering, exclusion of undated records, expired state and 404.**
- [x] **Step 2: Implement the schema and route reusing `match_scholarships`.**
- [x] **Step 3: Run the full suite and ruff.**
- [x] **Step 4: Commit.**

### Task 4: Deadline UI

**Files:**
- Create: `apps/web/src/types/deadline.ts`
- Modify: `apps/web/src/types/scholarship.ts`, `/scholarships`, `/admin/classifications`, `/readiness`
- Modify: `apps/web/src/app/page.tsx` only if a link needs updating

- [x] **Step 1: Add deadline fields to the scholarship type and show a badge on discovery cards.**
- [x] **Step 2: Add deadline date + notes inputs to the admin scholarship form.**
- [x] **Step 3: Add an "Upcoming deadlines" panel to the readiness page with urgency styles and official links.**
- [x] **Step 4: Run `npx tsc --noEmit` and `npm run build`.**
- [x] **Step 5: Commit and update `docs/progress.md`.**
