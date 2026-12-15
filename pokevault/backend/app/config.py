from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application configuration, populated from environment variables / .env."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # Local dev defaults to SQLite so the app runs with zero setup.
    # In production set DATABASE_URL to the Postgres connection string.
    database_url: str = "sqlite:///./pokevault.db"

    # Auth
    jwt_secret: str = "dev-secret-change-me"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 60 * 24 * 7  # one week

    # PokéWallet card API: card data + real TCGplayer/Cardmarket prices (incl.
    # brand-new sets pokemontcg.io doesn't price yet). Requires a free key.
    pokewallet_api_key: str | None = None
    pokewallet_base_url: str = "https://api.pokewallet.io"

    # Demo mode: exposes POST /api/auth/demo, which signs anyone in as a shared
    # "betatester" account without a password. It is an auth bypass, so it
    # defaults off and is turned on per environment in a local .env that is
    # never committed. Never enable it on a deployment holding real accounts.
    demo_mode: bool = False

    # Secret the daily price job has to send as "Authorization: Bearer <secret>".
    # Vercel Cron sends it on its own when CRON_SECRET is set in the project.
    # Left empty, the job refuses to run at all.
    cron_secret: str | None = None

    # Comma-separated list of origins allowed by CORS (the deployed frontend).
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
