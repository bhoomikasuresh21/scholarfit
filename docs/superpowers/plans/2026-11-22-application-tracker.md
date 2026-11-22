# Application Tracker Implementation Plan

> Completed on 2026-11-22. Kept as a record of the slice.

**Goal:** Let a student track their own progress on a sourced scholarship, from
interested to applied and decided, without pretending it is an official status.

**Architecture:** A `student_applications` row links one profile to one
scholarship and stores a self-reported stage plus private notes. Reads join the
sourced scholarship so the student sees the official link and published
deadline. Eligibility is untouched.

**Tech Stack:** FastAPI, SQLAlchemy async, Alembic, Next.js 16, Tailwind.

## Tasks

- [x] Task 1: Add `StudentApplication` model, migration `129f0a76edbe`, unique
      `(profile_id, scholarship_id)`, cascade deletes, and stage labels in
      `app/domain/applications/`.
- [x] Task 2: Add `POST/GET/PATCH/DELETE
      /api/v1/profiles/{profile_id}/applications` with 404 for unknown
      profile/scholarship/application, 409 for a duplicate, and automatic
      `submitted_at` / `decided_at` timestamps. Seven API tests.
- [x] Task 3: Add `/applications` page with remembered-profile loading, stage
      selector, private notes, deadline badge, official portal link, removal,
      and clear disclaimers. Add "Save to tracker" on discovery cards.
- [x] Task 4: Link the tracker from home and the saved-profile panel; update
      progress docs. Run backend tests, ruff, TypeScript, and production build.

## Deliberate limits

- No Aadhaar, bank details or certificate files.
- The tracker never submits an application and never claims an official result.
- Unknown stages are rejected; duplicate rows are impossible.
- Admin authentication is still required before public deployment.
