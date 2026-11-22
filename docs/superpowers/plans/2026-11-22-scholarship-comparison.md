# Scholarship Comparison View Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let a signed-in student compare up to four sourced scholarships side by side using the same published rules and explainability already used by matching.

**Architecture:** Reuse the existing public scholarship list and the owner-protected `/api/v1/matches` endpoint. A new client page selects scholarships, calls the existing APIs, and renders a comparison table with eligibility status, deadline, verification state, and per-criterion reasons. No new backend table or rule source is introduced; classification never decides eligibility.

**Tech Stack:** Next.js 16 App Router (client component), existing TypeScript API client, Tailwind CSS 4, FastAPI read-only endpoints.

**Spec:** `docs/superpowers/specs/2026-11-19-classification-and-advanced-profile-design.md` and the original product requirement for comparison.

## Global Constraints

- Eligibility is decided only by published rules through the deterministic engine; the comparison view must not invent a verdict.
- Every displayed record must have an official URL and a verification badge.
- Rejected records are never shown (the public list already excludes them).
- The profile is never public; comparison requires a remembered or entered profile ID and an authenticated session.
- ScholarFit scores and statuses are not official decisions; every page must say so.

## Review Focus

- A missing profile must show a clear message, not a blank table.
- A student must not see another student's data; the matches endpoint already enforces ownership.
- Zero selected scholarships must show an empty state.
- More than four selections must be prevented.
- Unverified records must be visibly marked as unverified.

---

### Task 1: Comparison page

**Files:**
- Create: `apps/web/src/app/compare/page.tsx`
- Modify: `apps/web/src/components/SessionBar.tsx`
- Modify: `apps/web/src/app/page.tsx`

**Interfaces:**
- Consumes: `GET /api/v1/scholarships` → `Scholarship[]`; `POST /api/v1/matches` → `MatchResponse`; `rememberedProfileId()` from `@/lib/profile-storage`.
- Produces: route `/compare` with a four-column comparison table.

- [x] **Step 1: Read Next.js docs and existing patterns** — confirm client components and fetch usage against `node_modules/next/dist/docs/01-app/01-getting-started/05-server-and-client-components.md` and `06-fetching-data.md`; mirror the existing `/scholarships` page patterns.
- [x] **Step 2: Implement the page** — load public scholarships, prefill profile from `?profile=` or local storage, allow up to four selections, POST `/api/v1/matches` with empty filters, filter results to selected slugs, render side-by-side attributes and criterion reasons.
- [x] **Step 3: Add navigation** — add a Compare link in `SessionBar` and a comparison card on the home grid.
- [x] **Step 4: Verify** — `npx tsc --noEmit`, `npm run build`, and live HTTP checks. Restore `apps/web/next-env.d.ts` after build.

### Task 2: Documentation and commit

- [x] **Step 1: Update `docs/progress.md`** with the comparison slice.
- [x] **Step 2: Mark all plan checkboxes complete** and commit/push the milestone.
