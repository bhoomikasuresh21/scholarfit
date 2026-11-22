# Hosted Database Pooler Fix Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Stop hosted API 500 errors caused by asyncpg prepared statements on Supabase's transaction pooler.

**Architecture:** Keep the existing module-level SQLAlchemy engine, but pass asyncpg connection arguments through `connect_args` instead of the database URL. A small pure helper returns the supported option so it can be pinned by a fast unit test. Documentation records why the URL form is wrong.

**Tech Stack:** FastAPI, SQLAlchemy 2.x async engine, asyncpg, Supabase Supavisor, Vercel.

## Global Constraints

- No schema changes.
- No credentials in committed files.
- Existing local/test database behavior must remain unchanged.
- Do not put `statement_cache_size` in `DATABASE_URL`.

---

### Task 1: Regression test and engine fix

**Files:**
- Create: `apps/api/tests/test_session_config.py`
- Modify: `apps/api/app/db/session.py`

- [x] **Step 1: Write the failing test**

`test_asyncpg_connect_args_disable_prepared_statements` asserts that the helper returns `{"statement_cache_size": 0}`.

- [x] **Step 2: Run it and watch it fail**

Expected: `ImportError: cannot import name 'asyncpg_connect_args'`.

- [x] **Step 3: Add the helper and wire it into the engine**

`create_async_engine(..., connect_args=asyncpg_connect_args(), pool_pre_ping=True)`.

- [x] **Step 4: Run the focused test**

Expected: 1 passed.

### Task 2: Documentation and deployment verification

**Files:**
- Modify: `docs/deployment.md`

- [x] **Step 1: Explain the pooler constraint and the correct `connect_args` location**

- [x] **Step 2: Run the full test suite and lint checks**

Expected: full pytest suite green; ruff check and format check clean.

- [x] **Step 3: Redeploy the API and verify live endpoints**

Expected: `/api/v1/scholarships` returns 200 with sourced records, `/api/v1/health/db` returns connected, and no new prepared-statement errors appear in Vercel logs.
