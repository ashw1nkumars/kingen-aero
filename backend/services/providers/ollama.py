"""Local Ollama / LM Studio / vLLM provider (OpenAI-compatible, no key).

The self-hostable, fully-offline "real LLM" option: run a model locally and
point OLLAMA_BASE_URL at its OpenAI-compatible endpoint.
"""

from __future__ import annotations

from core.config import get_settings
from services.providers.openai_compat import chat_complete


class OllamaProvider:
    name = "ollama"

    def __init__(self) -> None:
        settings = get_settings()
        self._base_url = settings.ollama_base_url
        self._model = settings.ollama_model
        self._max_tokens = settings.llm_max_tokens

    def complete(self, system: str, user: str) -> str:
        return chat_complete(
            self._base_url, "", self._model, system, user, self._max_tokens
        )
