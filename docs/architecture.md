# ScholarFit Architecture

## Product intent

ScholarFit turns a student profile into **explainable** scholarship matches.
It is not a scholarship directory. Eligibility is decided by a deterministic,
rule-based engine; the LLM is used only for language, explanation, and RAG.

## High-level shape

```
Next.js Web (App Router, TypeScript, Tailwind)
        | HTTPS/JSON
FastAPI (Python) — routes -> services -> domain -> repositories
        |                 domain/eligibility = pure rule engine
        +-> PostgreSQL + pgvector (source of truth)
        +-> Redis (cache / background jobs)
        +-> MinIO / S3 (uploaded documents)
        +-> Ollama: Qwen3 (chat), BGE-M3 (embeddings) via LlamaIndex
```

## Design rules (non-negotiable)

1. Eligibility, readiness, and match score are separate computations, each
   independently explainable.
2. The LLM must never invent or decide eligibility rules.
3. No scholarship record may be fabricated. Every record carries verification
   metadata and an official source.
4. Sensitive documents (Aadhaar/bank) are not stored by default.
5. Secrets come from environment variables, never source code.
6. Karnataka-first data coverage, but no state hard-coded into the model.

## Folder structure

```
apps/api/
  app/
    main.py                 app entrypoint
    core/                   config, security, dependencies
    api/v1/routes/          HTTP endpoints
    domain/                 pure business logic (eligibility, matching, ...)
    models/                 SQLAlchemy tables
    schemas/                Pydantic request/response models
    repositories/           database queries
    services/               orchestration
    db/                     engine, session, base
    ai/                     Ollama, RAG (later phase)
  alembic/                  database migrations
  tests/
apps/web/                   Next.js frontend (later step)
infra/docker/               local infrastructure definitions
docs/                       this documentation + plans
```

## Delivery approach

Built incrementally. Each step ends with runnable, tested software. The first
slice is intentionally database-independent; PostgreSQL/pgvector integration
is added as the next step, once Docker Desktop is available.
