from __future__ import annotations

from core.config import get_settings
from services.providers.base import get_provider
from services.providers.mock import MockProvider


def test_mock_keys_off_task_marker():
    provider = MockProvider()
    assert provider.name == "mock"
    suggest = provider.complete("TASK: suggest\nstyle", "inputs")
    feedback = provider.complete("TASK: feedback\nstyle", "inputs")
    explain = provider.complete("TASK: explain\nstyle", "inputs")
    assert suggest and feedback and explain
    # distinct tasks yield distinct canned text
    assert len({suggest, feedback, explain}) == 3


def test_get_provider_falls_back_to_mock(monkeypatch):
    monkeypatch.setenv("LLM_PROVIDER", "mock")
    get_settings.cache_clear()
    try:
        provider = get_provider()
        assert provider.name == "mock"
    finally:
        get_settings.cache_clear()
