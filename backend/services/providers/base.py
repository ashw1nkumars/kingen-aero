"""LLM provider interface + selection.

The whole surface the app depends on is one method - `complete(system, user)`.
Providers are duck-typed against `LLMProvider` (a Protocol), never subclassed,
so adding one is trivial. Concrete providers are imported lazily inside
`get_provider()` so optional SDKs/keys are only needed when actually selected.

The LLM only writes *text* (design suggestions / feedback / plain-language
explanations). All physics is analytical and lives in `helpers/`.
"""

from __future__ import annotations

from typing import Protocol

from core.config import get_settings


class LLMProvider(Protocol):
    name: str

    def complete(self, system: str, user: str) -> str: ...


def get_provider() -> LLMProvider:
    """Resolve the active provider from settings.

    `auto` probes cloud keys in priority order and falls back to the offline
    mock so the app always works with zero configuration.
    """
    settings = get_settings()
    choice = settings.llm_provider.lower()

    if choice == "openai":
        from services.providers.openai import OpenAIProvider

        return OpenAIProvider()
    if choice == "anthropic":
        from services.providers.anthropic import AnthropicProvider

        return AnthropicProvider()
    if choice == "openrouter":
        from services.providers.openrouter import OpenRouterProvider

        return OpenRouterProvider()
    if choice == "ollama":
        from services.providers.ollama import OllamaProvider

        return OllamaProvider()
    if choice == "mock":
        from services.providers.mock import MockProvider

        return MockProvider()

    if choice == "auto":
        if settings.openai_api_key:
            from services.providers.openai import OpenAIProvider

            return OpenAIProvider()
        if settings.anthropic_api_key:
            from services.providers.anthropic import AnthropicProvider

            return AnthropicProvider()
        if settings.openrouter_api_key:
            from services.providers.openrouter import OpenRouterProvider

            return OpenRouterProvider()

    from services.providers.mock import MockProvider

    return MockProvider()


def get_provider_by_name(name: str | None) -> LLMProvider:
    """Instantiate a specific provider by name (for a per-request override).

    Falls back to `get_provider()` for empty / "auto" / unknown names. Raises if
    the named provider is missing its key (the caller degrades gracefully).
    """
    choice = (name or "").lower()
    if choice == "openai":
        from services.providers.openai import OpenAIProvider

        return OpenAIProvider()
    if choice == "anthropic":
        from services.providers.anthropic import AnthropicProvider

        return AnthropicProvider()
    if choice == "openrouter":
        from services.providers.openrouter import OpenRouterProvider

        return OpenRouterProvider()
    if choice == "ollama":
        from services.providers.ollama import OllamaProvider

        return OllamaProvider()
    if choice == "mock":
        from services.providers.mock import MockProvider

        return MockProvider()
    return get_provider()
