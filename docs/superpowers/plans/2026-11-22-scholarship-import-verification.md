# Scholarship Import and Verification Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Make it safe and repeatable to add genuine Karnataka/India scholarship records from official sources, without inventing data or self-verifying records.

**Architecture:** JSON bulk import validates each row, enforces official domains, deduplicates by slug and official URL, and writes unverified records plus audit events. Administrators verify or reject records through protected endpoints and an admin review queue.

**Tech Stack:** FastAPI, SQLAlchemy asyncpg, Alembic, Pydantic, Next.js 16, TypeScript, Tailwind.

**Spec:** Product requirements supplied 2026-11-22 (official sources only; 5–10 genuine records; verification metadata; no secrets).

## Global Constraints

- Eligibility is deterministic and rule-based; classification never decides eligibility.
- Imported records always start `unverified`; no auto-verification.
- Official URLs only; no blogs, coaching sites or news articles.
- Never invent a deadline, rule or source citation.
- No Aadhaar, bank details, certificate files or passwords in import data.
- Every admin action is audited.

---

### Task 1: Official-source validation

**Files:**
- Create: `apps/api/app/domain/scholarships/sources.py`
- Create: `apps/api/app/domain/scholarships/__init__.py`
- Modify: `apps/api/app/core/config.py`
- Modify: `apps/api/app/schemas/scholarship.py`
- Test: `apps/api/tests/test_scholarship_import.py`

**Interfaces:**
- Produces: `official_source_error(url: str, extra_domains: tuple[str, ...] = ()) -> str | None`
- Produces: `is_official_source(url, extra_domains=()) -> bool`
- Config: `settings.extra_official_domains` (comma-separated).

- [x] **Step 1: Write failing domain tests** — accept a `.gov.in` URL; reject a commercial blog and an `ftp://` URL.
- [x] **Step 2: Run to verify RED** — validation passed the untrusted URL before the fix.
- [x] **Step 3: Implement suffix/host allowlist** — `.gov.in`, `.nic.in`, `.ac.in`, `.edu.in`, `aicte-india.org`; extend via env.
- [x] **Step 4: Wire into `ScholarshipCreate`** with a field validator.
- [x] **Step 5: Verify GREEN** and update old test fixtures from `example.com` to `example.gov.in`.

### Task 2: Bulk import service and CLI

**Files:**
- Create: `apps/api/app/services/scholarship_import.py`
- Create: `apps/api/app/db/import_scholarships.py`
- Test: `apps/api/tests/test_scholarship_import.py`

**Interfaces:**
- Produces: `ImportIssue(row, slug, message)`, `ImportReport(created, skipped, failed, dry_run, issues)`
- Produces: `async import_scholarships(db, rows, *, actor, dry_run=False) -> ImportReport`
- CLI: `python -m app.db.import_scholarships --file PATH --admin-email EMAIL [--dry-run]`

- [x] **Step 1: Write failing tests** — creates unverified rows, skips duplicate slugs, dry-run writes nothing, reports bad categories and non-official sources.
- [x] **Step 2: Run to verify RED** — module did not exist.
- [x] **Step 3: Implement per-row validation and savepoints** — one bad row does not discard the batch.
- [x] **Step 4: Add CLI** — requires an existing active admin; prints counts and row problems; exits non-zero on failures.
- [x] **Step 5: Verify GREEN.**

### Task 3: Verify/reject workflow

**Files:**
- Modify: `apps/api/app/api/v1/routes/scholarships.py`
- Modify: `apps/api/app/schemas/scholarship.py`
- Test: `apps/api/tests/test_scholarship_import.py`

**Interfaces:**
- Produces: `POST /api/v1/admin/scholarships/{id}/verify` body `{notes?: str}`
- Produces: `POST /api/v1/admin/scholarships/{id}/reject` body `{notes: str}`
- Requires at least one `ScholarshipRule` before verification.
- Rejection clears `verified_at`, records `verified_by` and the reason.

- [x] **Step 1: Write failing tests** — admin verify, reject, audit entries, zero-rule 422, student 403.
- [x] **Step 2: Run to verify RED** — routes missing.
- [x] **Step 3: Implement endpoints** with `require_admin`, audit and 404 handling.
- [x] **Step 4: Verify GREEN.**

### Task 4: Admin review queue and import documentation

**Files:**
- Modify: `apps/web/src/app/admin/classifications/page.tsx`
- Create: `data/scholarships/import-template.json`
- Create: `docs/scholarship-import.md`
- Modify: `docs/progress.md`

- [x] **Step 1: Add verification review section** — status filter, official link, rule count, review note, verify/reject buttons; verify disabled with zero rules.
- [x] **Step 2: Add safe template** — placeholder URL intentionally invalid until replaced; six-dimension categories; one sourced rule.
- [x] **Step 3: Document official-source rules, field list, dry-run, import and verification commands.**
- [x] **Step 4: Verify TypeScript and production build.**

### Task 5: Final verification and commit

- [x] Run full backend suite: 100 passed.
- [x] Ruff check and format check: clean; 85 files formatted.
- [x] `npx tsc --noEmit`: clean.
- [x] `npm run build`: succeeds.
- [x] Commit and push the milestone.

## Deliberate limits

- Import is a CLI operation, not a public upload form.
- No automatic web scraping: a human supplies and checks the official page.
- No verification expiry yet; re-checking can be added with a scheduled review.
- No scholarship records are seeded. The first real batch needs official data
  from the project owner.
