"""Health / readiness probes."""

from __future__ import annotations

from fastapi import APIRouter

from db.redis import ping_redis
from db.session import ping_db

router = APIRouter(tags=["health"])


@router.get("/api/health")
async def health() -> dict[str, str]:
    """Liveness probe - no external dependencies, safe for CI."""
    return {"status": "ok", "service": "kingen-aero", "version": "0.1.0"}


@router.get("/api/health/ready")
async def ready() -> dict[str, object]:
    """Readiness probe - reports Postgres + Redis connectivity."""
    db_ok = await ping_db()
    redis_ok = await ping_redis()
    return {
        "status": "ok" if (db_ok and redis_ok) else "degraded",
        "postgres": db_ok,
        "redis": redis_ok,
    }
