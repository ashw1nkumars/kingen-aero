from __future__ import annotations

from core.config import Settings


def test_settings_have_working_defaults(monkeypatch):
    for key in ("LLM_PROVIDER", "DATABASE_URL", "REDIS_URL"):
        monkeypatch.delenv(key, raising=False)
    settings = Settings(_env_file=None)
    assert settings.llm_provider == "auto"
    assert settings.redis_url.startswith("redis://")
    assert "postgresql+asyncpg" in settings.database_url
    assert settings.cors_origin_list
    # broker/backend derive from redis unless overridden
    assert settings.broker == settings.redis_url
