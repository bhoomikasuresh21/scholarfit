# Optional Email Delivery Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: use `superpowers:subagent-driven-development` or `superpowers:executing-plans` to implement this plan task-by-task.

**Goal:** Let an administrator send a stored private reminder by email and see a permanent, credential-free delivery log, while keeping ScholarFit fully functional with no provider configured.

**Architecture:** The existing in-app reminder table stays the source of truth. A small adapter returns `sent`, `failed` or `skipped`; a delivery table records every attempt. Admin-only endpoints trigger and list deliveries. The web admin console selects a profile, shows its reminders, and displays the log. No automatic background sending is introduced.

**Tech Stack:** FastAPI, SQLAlchemy asyncpg, Alembic, stdlib `urllib` for Resend, Next.js 16 client page.

**Spec:** Original product requirement: deadline reminders and notification log; email optional because the owner has no provider yet.

## Global Constraints

- No password, API key or token in source control, logs or API responses.
- Default `EMAIL_PROVIDER=none` must be a safe no-op.
- Only an authenticated admin may trigger delivery or read the log.
- Reminder copy must keep the "not an official notice" disclaimer.
- In-app reminders must keep working without email.

## Review Focus

- Student must never read the admin delivery log.
- Provider failures must be logged, not raised to the user as a 500.
- Email bodies must include an absolute link via `PUBLIC_APP_URL`.
- Delivery log must never contain the Resend key.

---

### Task 1: Email adapter and delivery log model

**Files:** `app/core/config.py`, `app/services/email.py`, `app/db/models.py`, Alembic revision.

- [x] Add `EMAIL_PROVIDER`, `EMAIL_FROM`, `RESEND_API_KEY`, `PUBLIC_APP_URL` settings.
- [x] Implement `EmailResult` and `send_email()` with `none`/`resend`/unknown handling.
- [x] Add `notifications.emailed_at` and `notification_deliveries` table.
- [x] Generate, lint and apply the Alembic revision.

### Task 2: Admin delivery endpoints

**Files:** `app/schemas/notification.py`, `app/services/notification_delivery.py`, `app/api/v1/routes/notifications.py`, `app/main.py`.

- [x] Add `NotificationDeliveryRead` schema.
- [x] Add `deliver_notification()` that logs attempts and audits without secrets.
- [x] Add `POST /api/v1/admin/notifications/{id}/deliver` and `GET /api/v1/admin/notifications/deliveries`, both admin-only.
- [x] Register the admin router.

### Task 3: Tests

**Files:** `tests/test_notification_delivery.py`.

- [x] RED: written before implementation; collection failed on missing `app.services.email`.
- [x] GREEN: admin delivery and log; skipped default; failed delivery recorded; students 403; unknown ID 404.

### Task 4: Web admin console and docs

**Files:** `src/types/notification.ts`, `src/app/admin/notifications/page.tsx`, `src/components/SessionBar.tsx`, `.env.example`, `apps/api/.env.example`, `docs/progress.md`, `docs/deployment.md`.

- [x] Add `emailed_at` and `NotificationDelivery` types.
- [x] Add `/admin/notifications` with profile select, send buttons and delivery table.
- [x] Add "Email log" admin nav link.
- [x] Document email env vars, owner contact email and admin email; never store a password.

## Deliberate Limits

- No scheduled or automatic email; admin triggers each send.
- No password reset email; the adapter is for reminders only.
- No HTML email, attachments, unsubscribe list or bounce handling.
- Resend is the only implemented provider; unknown providers are logged as failures.
- Email is off by default, so no external call happens in tests or local development.

## Verification

- `pytest -q tests/test_notification_delivery.py` → 5 passed.
- Full backend suite, ruff, TypeScript, production build and live HTTP smoke recorded in `docs/progress.md` after completion.
