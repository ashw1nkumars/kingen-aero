"""Environment-driven settings.

Every field has a working default, so the app boots with an empty environment
and falls back to the offline mock LLM provider - no API key required.
"""

from __future__ import annotations

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore", case_sensitive=False)

    # ── Core services ────────────────────────────────────────────────────────
    database_url: str = "postgresql+asyncpg://kingen:kingen@localhost:5432/kingen_aero"
    redis_url: str = "redis://localhost:6379/0"

    # ── LLM provider (bring-your-own) ────────────────────────────────────────
    # auto | mock | openai | anthropic | openrouter | ollama
    llm_provider: str = "auto"
    llm_max_tokens: int = 4000

    openai_api_key: str = ""
    openai_base_url: str = "https://api.openai.com/v1"
    openai_model: str = "gpt-4o-mini"

    anthropic_api_key: str = ""
    anthropic_model: str = "claude-sonnet-5"

    openrouter_api_key: str = ""
    openrouter_model: str = "deepseek/deepseek-chat"

    ollama_base_url: str = "http://localhost:11434/v1"
    ollama_model: str = "llama3.1"

    # ── Uploaded-model storage ───────────────────────────────────────────────
    mesh_dir: str = "data/meshes"

    # ── Limits ───────────────────────────────────────────────────────────────
    rate_limit_analyze: int = 240
    rate_limit_window_seconds: int = 3600

    # ── CORS (nginx makes prod same-origin; this is for local dev) ───────────
    cors_origins: str = "http://localhost:5173,http://localhost:4173"

    # ── Celery (derive from redis unless explicitly overridden) ──────────────
    celery_broker_url: str = ""
    celery_result_backend: str = ""

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def broker(self) -> str:
        return self.celery_broker_url or self.redis_url

    @property
    def backend(self) -> str:
        return self.celery_result_backend or self.redis_url


@lru_cache
def get_settings() -> Settings:
    return Settings()
