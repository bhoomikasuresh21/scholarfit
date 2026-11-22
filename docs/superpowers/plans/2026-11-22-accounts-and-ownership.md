# Accounts, Ownership and Admin Protection Implementation Plan

> **Status:** completed on 2026-11-22. Kept as the record of what shipped and
> what is deliberately postponed.

**Goal:** Make ScholarFit safe for real people: accounts, owned profiles,
protected admin actions and an audit trail, without changing the existing
eligibility logic.

**Architecture:** Email/password accounts with scrypt password hashing and
revocable, hashed session tokens. The browser keeps the token in an HttpOnly
cookie; API clients may use a Bearer header. Profile-scoped services resolve the
signed-in owner before returning data. Admin writes require the `admin` role.
Administrative and profile changes append an audit event.

**Tech stack:** FastAPI, SQLAlchemy async, PostgreSQL, Alembic, Next.js 16,
TypeScript, Tailwind.

## Global Constraints

- Eligibility remains deterministic and rule-based; authentication never
  changes a match result.
- Missing and unauthorised profiles both return 404.
- No password, session token or private note content is written to the audit log.
- No Aadhaar, bank details or certificate files are collected.
- No public deployment until hosting, real records and legal pages exist.

## Tasks

- [x] **Task 1: Security primitives.** Add `app/core/security.py` with scrypt
      hashing, password verification, opaque session tokens and SHA-256 token
      hashes.
- [x] **Task 2: Account and audit tables.** Add `users`, `user_sessions`,
      `audit_events` and nullable `student_profiles.user_id`; generate and test
      reversible migration `898d8914b4e7`.
- [x] **Task 3: Auth API.** `POST /auth/register`, `POST /auth/login`,
      `POST /auth/logout`, `GET /auth/me`; HttpOnly SameSite=Lax cookie, secure
      flag only in production; duplicate email 409; invalid credentials 401.
- [x] **Task 4: Ownership and roles.** Require a signed-in user on profile
      creation and on every profile-scoped endpoint. Use
      `get_profile_for_user` (owner or admin, otherwise 404). Require
      `require_admin` on all admin writes.
- [x] **Task 5: Audit trail.** Record registrations, sign-ins, profile
      create/update, document claim/verify, application create/update/delete,
      category and scholarship changes. Expose
      `GET /api/v1/admin/audit/events` to admins.
- [x] **Task 6: Web sign-in.** Add `/login` with sign-in/register tabs, a session
      bar with role-aware navigation, 401 redirect handling, and an admin notice
      on the taxonomy page.
- [x] **Task 7: Tests and verification.** Ten auth tests cover sessions, roles,
      cross-student access and audit. The full suite is 92 tests; Ruff, TypeScript
      and the production build pass. Live smoke test confirmed anonymous 401,
      admin login, student registration and profile creation, cross-student 404,
      admin read, category creation/deactivation and audit events.

## Deliberate limits

- No password reset, email verification, two-factor authentication or rate
  limiting yet. These are required before public launch.
- One role flag (`student` / `admin`); no granular verifier role yet.
- Existing profiles created before accounts are not automatically claimed.
- The optional Basic Auth demo proxy remains available through
  `SCHOLARFIT_DEMO_PASSWORD`, but it is not a substitute for accounts.

## Next

Saved scholarships and reminders, the admin verification workflow, the first
real sourced records, and deployment hardening.
