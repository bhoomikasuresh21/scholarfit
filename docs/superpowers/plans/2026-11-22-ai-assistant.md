# AI Assistant (Grounded Q&A) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: use superpowers:test-driven-development for each task. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Add an AI assistant that answers questions only from verified scholarship records and always cites official sources, without ever deciding eligibility.

**Architecture:** A pure retrieval layer selects the most relevant verified records and their published rules. A generator tries local Ollama over HTTP; if unavailable, a deterministic extractive answer is returned. The API owns authorization and response shaping; the web page is a thin chat UI.

**Tech Stack:** FastAPI, SQLAlchemy async, stdlib `urllib` for Ollama, Pydantic schemas, Next.js client component.

**Spec:** `docs/architecture.md` non-negotiables: eligibility is rule-based only, no fabricated records, every record has an official source.

## Global Constraints

- Only `verification_status == "verified"` scholarships may be used as context.
- Every answer must include citations with official URLs when records are used.
- The assistant must never output an eligibility status or decide eligibility.
- Local Ollama is optional; absence must degrade to a deterministic, cited answer.
- No secrets are exposed to the browser.

## Review Focus

- No verified records → honest empty answer, no invented scheme names.
- Ollama unreachable → fallback still cites sources and does not crash.
- Student ownership → `profile_id` from another user is rejected as 404.
- Prompt injection in the question must not override the system instruction.
- Unverified/rejected records must never appear in context or citations.

---

### Task 1: Retrieval and answer service

**Files:**
- Create `apps/api/app/domain/assistant/__init__.py`
- Create `apps/api/app/domain/assistant/retrieval.py`
- Create `apps/api/app/services/assistant.py`
- Modify `apps/api/app/core/config.py`
- Test `apps/api/tests/test_assistant.py`

- [x] **Step 1: Write failing tests for retrieval, citations, fallback, and prompt**

- [x] **Step 2: Run them and confirm they fail**

- [x] **Step 3: Implement retrieval + generator/fallback service**

- [x] **Step 4: Run tests and confirm they pass**

- [x] **Step 5: Commit**

### Task 2: API endpoint and authorization

**Files:**
- Create `apps/api/app/schemas/assistant.py`
- Create `apps/api/app/api/v1/routes/assistant.py`
- Modify `apps/api/app/main.py`
- Test `apps/api/tests/test_assistant.py`

- [x] **Step 1: Write failing endpoint tests**

- [x] **Step 2: Run them and confirm they fail**

- [x] **Step 3: Implement POST `/api/v1/assistant/ask`**

- [x] **Step 4: Run full suite + ruff**

- [x] **Step 5: Commit**

### Task 3: Web assistant page

**Files:**
- Create `apps/web/src/types/assistant.ts`
- Create `apps/web/src/app/assistant/page.tsx`
- Modify `apps/web/src/components/SessionBar.tsx`
- Modify `apps/web/src/app/page.tsx`

- [x] **Step 1: Add client types and page**

- [x] **Step 2: Add navigation and home link**

- [x] **Step 3: Run `npx tsc --noEmit` and `npm run build`**

- [x] **Step 4: Commit**

### Task 4: Docs and live verification

**Files:**
- Modify `docs/progress.md`
- Modify `.env.example`

- [x] **Step 1: Document Ollama settings and limits**

- [x] **Step 2: Restart API and smoke-test the endpoint and page**

- [x] **Step 3: Push milestone**
