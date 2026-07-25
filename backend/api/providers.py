"""BYO-provider config/health + the LLM design advisor endpoint."""

from __future__ import annotations

import hashlib

from fastapi import APIRouter, Depends
from fastapi.concurrency import run_in_threadpool

from api.deps import rate_limit
from core.config import get_settings
from db.redis import cache_get, cache_set
from schemas.analysis import AdviceOut, AdviceRequest
from services.advisor import build_advice
from services.providers import get_provider

router = APIRouter(prefix="/api", tags=["providers"])


@router.get("/providers")
async def providers() -> dict:
    """Report configured providers + which one resolves. Never leaks keys."""
    s = get_settings()
    try:
        resolved = get_provider().name
    except Exception:
        resolved = "misconfigured"
    return {
        "active": s.llm_provider,
        "resolved": resolved,
        "available": {
            "mock": True,
            "openai": bool(s.openai_api_key),
            "anthropic": bool(s.anthropic_api_key),
            "openrouter": bool(s.openrouter_api_key),
            "ollama": True,
        },
        "models": {
            "mock": "deterministic offline",
            "openai": s.openai_model,
            "anthropic": s.anthropic_model,
            "openrouter": s.openrouter_model,
            "ollama": s.ollama_model,
        },
    }


@router.post("/analysis/advice", response_model=AdviceOut, dependencies=[Depends(rate_limit)])
async def advice(req: AdviceRequest) -> AdviceOut:
    key = "kingen:advice:" + hashlib.sha256(req.model_dump_json().encode()).hexdigest()[:16]
    try:
        cached = await cache_get(key)
    except Exception:
        cached = None
    if cached:
        return AdviceOut(**cached)

    result = await run_in_threadpool(
        build_advice, req.vehicle_type, req.params, req.spec, req.provider
    )
    try:
        await cache_set(key, result, ttl=3600)
    except Exception:
        pass
    return AdviceOut(**result)
