"""Shared FastAPI dependencies."""

from __future__ import annotations

from fastapi import HTTPException, Request

from core.config import get_settings
from db.redis import check_rate_limit


async def rate_limit(request: Request) -> None:
    """Per-IP fixed-window limiter for expensive endpoints.

    Fails open if Redis is unavailable so the app stays usable offline.
    """
    settings = get_settings()
    client = request.client.host if request.client else "unknown"
    key = f"kingen:ratelimit:{request.url.path}:{client}"
    try:
        allowed = await check_rate_limit(
            key, settings.rate_limit_analyze, settings.rate_limit_window_seconds
        )
    except Exception:
        return
    if not allowed:
        raise HTTPException(
            status_code=429,
            detail="Rate limit exceeded. Try again later.",
            headers={"Retry-After": str(settings.rate_limit_window_seconds)},
        )
