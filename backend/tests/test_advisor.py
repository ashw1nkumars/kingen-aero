from __future__ import annotations

from core.config import get_settings
from schemas.specification import SpecificationInput
from services.advisor import build_advice
from services.recommendation import build_base_model


def test_advice_uses_mock_and_returns_text(monkeypatch):
    monkeypatch.setenv("LLM_PROVIDER", "mock")
    get_settings.cache_clear()
    try:
        params = build_base_model("drone", SpecificationInput())
        out = build_advice("drone", params, SpecificationInput())
        assert out["provider"] == "mock"
        assert out["feedback"]
        assert out["explanation"]
    finally:
        get_settings.cache_clear()


def test_provider_override_selects_named_provider():
    params = build_base_model("drone", SpecificationInput())
    out = build_advice("drone", params, SpecificationInput(), provider_name="mock")
    assert out["provider"] == "mock"
    assert out["feedback"]
