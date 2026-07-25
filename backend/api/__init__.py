"""API router aggregation. One module per purpose; each declares its own paths."""

from __future__ import annotations

from fastapi import APIRouter

from api.health import router as health_router

api_router = APIRouter()
api_router.include_router(health_router)
