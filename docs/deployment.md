# Deployment preparation (low-cost stack)

Chosen stack (student project, no custom domain yet):

| Part | Host | Notes |
|---|---|---|
| Web (`apps/web`) | **Vercel** | Use the free `*.vercel.app` URL during development. |
| Database | **Neon** or **Supabase PostgreSQL** | Both offer a free tier. Keep the local Docker database for development. |
| API (`apps/api`) | A small managed web service such as **Render** | Not a VPS. FastAPI cannot run as a plain static Vercel site, so it needs its own small web host. This can be changed later without touching the web app. |
| Email | Optional; **Resend** later | No email is sent today. |
| Domain | None yet | Use the free Vercel URL. |

**No public link is published yet.** Accounts, ownership, admin roles, the
audit trail and the sourcing workflow are in place, but the first 5–10 real
scholarship records still need to be supplied and verified.

## 1. Database

1. Create a Postgres database on Neon or Supabase.
2. Copy its **pooled** connection string and convert it for async SQLAlchemy:

   ```text
   postgresql+asyncpg://USER:PASSWORD@HOST-POOLER:5432/DATABASE?sslmode=require
   ```

3. Keep the password in the host's secret/environment settings. Never commit it.
4. Run migrations once from the API environment:

   ```bash
   cd apps/api
   alembic upgrade head
   python -m app.db.seed          # taxonomy only, never scholarship records
   ```

## 2. API host

Set these environment variables on the API service:

| Variable | Example | Purpose |
|---|---|---|
| `ENVIRONMENT` | `production` | Makes session cookies `Secure`. |
| `DATABASE_URL` | Neon/Supabase URL above | Database connection. |
| `EXTRA_OFFICIAL_DOMAINS` | `example.org` | Optional extra official scholarship source domains. |
| `EMAIL_PROVIDER` | `none` or `resend` | `none` keeps reminders in-app; `resend` enables admin-triggered email. |
| `EMAIL_FROM` | `ScholarFit <notifications@your-verified-domain>` | Verified sender address (Resend). |
| `RESEND_API_KEY` | Secret from Resend | Never commit; store in host secret settings only. |
| `PUBLIC_APP_URL` | `https://your-app.vercel.app` | Absolute base URL used in reminder email links. |

Start command:

```bash
alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port 8000
```

Check `GET /api/v1/health/db` returns `{"status":"ok","database":"connected"}`.

Create the first admin **after** the owner supplies an email. Run it as a one-off
command on the host, with the password only in that host's secret settings:

```bash
ADMIN_EMAIL=Bhoomikasuresh573@gmail.com ADMIN_PASSWORD=... python -m app.db.seed_users
```

The password is hashed with scrypt and never printed or stored in the repo.

## 3. Web on Vercel

Import the repo with root directory `apps/web` and framework preset Next.js.

| Variable | Example | Purpose |
|---|---|---|
| `API_PROXY_TARGET` | `https://scholarfit-api.onrender.com` | Server-side rewrite target for `/api/v1/*`. |
| `NEXT_PUBLIC_SITE_NAME` | `ScholarFit` | Public name. |
| `NEXT_PUBLIC_INSTITUTION_NAME` | College / department | Shown in the footer. |
| `NEXT_PUBLIC_CONTACT_EMAIL` | `Bhoomikasuresh573@gmail.com` | Shown in footer and legal page. |
| `NEXT_PUBLIC_LEGAL_NOTICE` | Short disclaimer | Shown in footer and legal page. |

The browser only calls the Vercel origin; Next.js rewrites `/api/v1/*` to the
API host, so no CORS configuration is needed. `NEXT_PUBLIC_*` values are public
by design — never put secrets there.

## 4. Before publishing a link

- [ ] Replace legal/contact placeholders with reviewed text and a real address.
- [ ] Supply 5–10 genuine records using
      [the import workflow](scholarship-import.md); keep them unverified until
      a human checks each official page, then verify or reject them.
- [ ] Confirm the admin account is the owner's email and that no dev admin
      password is reused.
- [ ] Confirm `ENVIRONMENT=production` so cookies use `Secure`.
- [ ] Add backups and basic monitoring for the database and API.
- [ ] Review rate limiting, password reset and email verification (not built yet).

## Local development

```bash
# API
cd apps/api
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000

# Web
cd apps/web
npm run dev          # never pass --host to Next 16
```

Locally `API_PROXY_TARGET` defaults to `http://127.0.0.1:8000`, so the free
Vercel configuration does not change the development setup.
