# In-app notifications and reminder log Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: use TDD. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Store private, per-profile reminders generated from tracked deadlines and readiness gaps, and show them in a simple in-app page. Email delivery (Resend) is a later adapter; this slice does not send email.

**Architecture:** New `Notification` table keyed by profile + kind + reference so refreshes are idempotent. A service derives reminders from the existing application tracker and document checklist. API routes enforce profile ownership. Web adds a `/notifications` page.

**Tech Stack:** FastAPI, SQLAlchemy asyncpg, Alembic, Next.js 16.

## Tasks

### Task 1: Notification model and migration
- [x] Add `Notification` model to `app/db/models.py`.
- [x] Generate and apply an Alembic revision; verify upgrade/downgrade.

### Task 2: Notification service and API
- [x] Write failing tests: refresh creates deadline and document reminders, duplicate refresh does not duplicate, mark read, private ownership, unknown profile 404.
- [x] Add `app/services/notifications.py`, `app/schemas/notification.py`, `app/api/v1/routes/notifications.py`; register router.
- [x] Run full backend suite and Ruff.

### Task 3: Web page
- [x] Add notification types and `/notifications` page with profile load, refresh, read/unread, links and disclaimer.
- [x] Add nav link; verify TypeScript and build.

### Task 4: Docs and milestone
- [x] Update `docs/progress.md`; commit and push.
