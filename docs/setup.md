# Local Setup

## Prerequisites

- Node.js + npm (installed)
- Python 3.11+ (installed: 3.14.7; fall back to 3.12 if a dependency lacks a wheel)
- Git (installed)
- Ollama (installed; models pulled in a later phase)
- **Docker Desktop (installed and working)** — WSL 2 was repaired with `wsl --update` on
  2026-11-18; if Docker ever reports "WSL update required", run `docker desktop restart`.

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

Then open `http://localhost:8000/api/v1/health` — expect `{"status":"ok"}` (liveness).

## Infrastructure

```powershell
docker compose -f infra/docker/docker-compose.yml up -d
docker compose -f infra/docker/docker-compose.yml ps
```

This starts PostgreSQL + pgvector and Redis. MinIO is deferred: the public
`minio/minio` Docker Hub repository returns 404, so object storage will be
added with a verified image when document upload is implemented.

## Database migrations

Run from `apps/api` (the URL comes from `Settings`, not from `alembic.ini`):

```powershell
.\.venv\Scripts\alembic.exe upgrade head
.\.venv\Scripts\alembic.exe current
```

Then `http://localhost:8000/api/v1/health/db` should return
`{"status":"ok","database":"connected"}`. If PostgreSQL is down it returns
HTTP 503 with `{"status":"error","database":"unavailable"}`, while the plain
liveness endpoint still returns `{"status":"ok"}`.

## Accounts and admin (development)

Create or promote the first administrator from `apps/api`:

```powershell
$env:ADMIN_EMAIL="you@example.com"
$env:ADMIN_PASSWORD="choose-a-strong-password"
$env:ADMIN_NAME="Your Name"
.\.venv\Scripts\python.exe -m app.db.seed_users
```

The command is safe to run again: it creates the account if missing, promotes it
to `admin`, and never prints or stores the password in the repository. Sign in
at `http://localhost:3000/login`; registration creates a `student` account.

Rules enforced by the API:

- `POST /api/v1/profiles` needs a signed-in user; a profile is linked to that
  user through `student_profiles.user_id`.
- Profile, document, readiness, match, deadline and application endpoints check
  ownership. Another student receives 404, which avoids confirming that a
  profile exists.
- All `/admin/*` write endpoints require the `admin` role; students get 403.
- Sessions are HttpOnly cookies valid for seven days and can be revoked with
  logout. API clients may send `Authorization: Bearer <token>` instead.
- Admin actions are written to `audit_events` and can be reviewed at
  `GET /api/v1/admin/audit/events`.

Never commit real passwords, API keys, Aadhaar numbers or bank details. Use
environment variables for secrets.
