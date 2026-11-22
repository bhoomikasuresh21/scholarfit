from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment / .env file."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_name: str = "ScholarFit API"
    environment: str = "development"
    database_url: str = "postgresql+asyncpg://scholarfit:scholarfit_dev_password@localhost:5432/scholarfit"
    # Comma-separated extra official domains approved for scholarship sources.
    extra_official_domains: str = ""


settings = Settings()
