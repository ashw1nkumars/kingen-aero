"""OpenAI (or any OpenAI-compatible) provider."""

from __future__ import annotations

from core.config import get_settings
from services.providers.openai_compat import chat_complete


class OpenAIProvider:
    name = "openai"

    def __init__(self) -> None:
        settings = get_settings()
        if not settings.openai_api_key:
            raise RuntimeError("OPENAI_API_KEY is not set.")
        self._base_url = settings.openai_base_url
        self._key = settings.openai_api_key
        self._model = settings.openai_model
        self._max_tokens = settings.llm_max_tokens

    def complete(self, system: str, user: str) -> str:
        return chat_complete(
            self._base_url, self._key, self._model, system, user, self._max_tokens
        )
