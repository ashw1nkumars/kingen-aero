"""Shared HTTP client for OpenAI-compatible chat-completions endpoints.

Reused by the OpenAI, OpenRouter and Ollama/LM-Studio providers - they differ
only by base URL, key and model. Handles 429 backoff and surfaces error bodies.
"""

from __future__ import annotations

import time

import httpx


def chat_complete(
    base_url: str,
    api_key: str,
    model: str,
    system: str,
    user: str,
    max_tokens: int,
    timeout: float = 120.0,
) -> str:
    url = base_url.rstrip("/") + "/chat/completions"
    headers = {"Content-Type": "application/json"}
    if api_key:
        headers["Authorization"] = f"Bearer {api_key}"
    payload = {
        "model": model,
        "max_tokens": max_tokens,
        "messages": [
            {"role": "system", "content": system},
            {"role": "user", "content": user},
        ],
    }

    last_error = "LLM request failed"
    for attempt in range(3):
        resp = httpx.post(url, headers=headers, json=payload, timeout=timeout)
        if resp.status_code == 429:
            retry_after = resp.headers.get("Retry-After")
            delay = float(retry_after) if retry_after else float(2**attempt)
            last_error = f"429 rate limited: {resp.text[:200]}"
            time.sleep(min(delay, 20.0))
            continue
        if resp.status_code >= 400:
            raise RuntimeError(f"LLM HTTP {resp.status_code}: {resp.text[:300]}")
        data = resp.json()
        return data["choices"][0]["message"]["content"]

    raise RuntimeError(last_error)
