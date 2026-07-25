"""API router aggregation. One module per purpose; each declares its own paths."""

from __future__ import annotations

from fastapi import APIRouter

from api.analysis import router as analysis_router
from api.designs import router as designs_router
from api.health import router as health_router
from api.printing import router as printing_router
from api.providers import router as providers_router
from api.specifications import router as specifications_router

api_router = APIRouter()
api_router.include_router(health_router)
api_router.include_router(designs_router)
api_router.include_router(specifications_router)
api_router.include_router(analysis_router)
api_router.include_router(printing_router)
api_router.include_router(providers_router)
