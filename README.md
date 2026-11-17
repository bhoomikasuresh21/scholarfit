# ScholarFit

**Find what you qualify for. Understand why. Get ready to apply.**

ScholarFit is an AI-powered scholarship and government-scheme eligibility and
readiness platform. It is an intelligence layer above existing portals: it
explains *why* a student matches an opportunity, what is missing, which
documents are needed, when to apply, and where the official application is.

> Status: **Foundation phase.** The repository structure, documentation, and a
> tested backend health endpoint are in place. Product features are built
> incrementally, one verified step at a time.

## Layout

```
apps/api/            Python FastAPI backend
apps/web/            Next.js frontend (added in a later step)
infra/docker/        Local infrastructure (Postgres+pgvector, Redis, MinIO)
docs/                Architecture, setup, progress, and plans
```

See `docs/setup.md` for setup instructions and `docs/progress.md` for what is
done and what is next.
