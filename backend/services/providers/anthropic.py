"""Anthropic Messages API provider (via httpx, no SDK dependency)."""

from __future__ import annotations

import time

import httpx

from core.config import get_settings

_URL = "https://api.anthropic.com/v1/messages"
_VERSION = "2023-06-01"


class AnthropicProvider:
    name = "anthropic"

    def __init__(self) -> None:
        settings = get_settings()
        if not settings.anthropic_api_key:
            raise RuntimeError("ANTHROPIC_API_KEY is not set.")
        self._key = settings.anthropic_api_key
        self._model = settings.anthropic_model
        self._max_tokens = settings.llm_max_tokens

    def complete(self, system: str, user: str) -> str:
        headers = {
            "x-api-key": self._key,
            "anthropic-version": _VERSION,
            "content-type": "application/json",
        }
        payload = {
            "model": self._model,
            "max_tokens": self._max_tokens,
            "system": system,
            "messages": [{"role": "user", "content": user}],
        }
        last_error = "Anthropic request failed"
        for attempt in range(3):
            resp = httpx.post(_URL, headers=headers, json=payload, timeout=120.0)
            if resp.status_code == 429:
                retry_after = resp.headers.get("retry-after")
                delay = float(retry_after) if retry_after else float(2**attempt)
                last_error = f"429 rate limited: {resp.text[:200]}"
                time.sleep(min(delay, 20.0))
                continue
            if resp.status_code >= 400:
                raise RuntimeError(f"Anthropic HTTP {resp.status_code}: {resp.text[:300]}")
            data = resp.json()
            return "".join(
                block.get("text", "")
                for block in data.get("content", [])
                if block.get("type") == "text"
            )
        raise RuntimeError(last_error)
