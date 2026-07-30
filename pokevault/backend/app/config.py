from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application configuration, populated from environment variables / .env."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # Local dev defaults to SQLite so the app runs with zero setup.
    # In production (Render) set DATABASE_URL to the Postgres connection string.
    database_url: str = "sqlite:///./pokevault.db"

    # Auth
    jwt_secret: str = "dev-secret-change-me"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 60 * 24 * 7  # one week

    # PokéTCG API. Works without a key, but a key raises the rate limit.
    poketcg_api_key: str | None = None
    poketcg_base_url: str = "https://api.pokemontcg.io/v2"

    # Comma-separated list of origins allowed by CORS (the deployed frontend).
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
