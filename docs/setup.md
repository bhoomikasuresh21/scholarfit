# Local Setup

## Prerequisites

- Node.js + npm (installed)
- Python 3.11+ (installed: 3.14.7; fall back to 3.12 if a dependency lacks a wheel)
- Git (installed)
- Ollama (installed; models pulled in a later phase)
- **Docker Desktop (NOT yet installed — requires administrator rights)**

On this machine, PowerShell blocks `npm.ps1`. Fix it once with:

```powershell
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```

## Backend (available now, no Docker needed)

```powershell
cd apps/api
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -e ".[dev]"
.\.venv\Scripts\python.exe -m pytest -v
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

Then open `http://localhost:8000/api/v1/health` — expect `{"status":"ok"}`.

## Infrastructure (after installing Docker Desktop)

```powershell
docker compose -f infra/docker/docker-compose.yml up -d
docker compose -f infra/docker/docker-compose.yml ps
```

This starts PostgreSQL + pgvector, Redis, and MinIO. Database integration into
the API is the next implementation step after that.
