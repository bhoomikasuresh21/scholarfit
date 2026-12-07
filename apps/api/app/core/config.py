from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment / .env file."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_name: str = "ScholarFit API"
    environment: str = "development"
    database_url: str = "postgresql+asyncpg://scholarfit:scholarfit_dev_password@localhost:5432/scholarfit"
    # Comma-separated extra official domains approved for scholarship sources.
    extra_official_domains: str = ""

    # Optional local Ollama for the assistant. Absence degrades to a cited,
    # deterministic answer built from verified records only.
    ollama_base_url: str = "http://127.0.0.1:11434"
    ollama_model: str = "qwen3:4b"
    ollama_timeout_seconds: float = 20.0
    assistant_context_limit: int = 5

    # Optional email delivery. "none" keeps reminders in-app only. Resend is
    # supported without adding a Python SDK; the key is read from the environment
    # and is never logged or returned by an API.
    email_provider: str = "none"
    email_from: str = "ScholarFit <notifications@example.invalid>"
    resend_api_key: str = ""
    public_app_url: str = "http://localhost:3000"

    # Supabase Auth is the OAuth provider. The publishable/anon key is safe
    # for this server-to-server user lookup; never put a service-role key here.
    supabase_url: str = ""
    supabase_anon_key: str = ""

    # Google sign-in (OAuth 2.0). Empty client id/secret disables the
    # /auth/google endpoints (they redirect back to login with an error).
    # The client secret lives only in the real .env, never in source control.
    google_client_id: str = ""
    google_client_secret: str = ""
    # Google redirects to the browser-facing app origin; Next.js proxies this
    # path to the API so the session cookie remains on the public origin.
    google_redirect_uri: str = "http://localhost:3000/api/v1/auth/google/callback"


settings = Settings()
