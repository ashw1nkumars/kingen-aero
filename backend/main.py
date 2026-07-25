"""Kingen Aero API - app factory.

Mounts the aggregated router under `api/`. All heavy math (aerodynamics,
weight/balance, wind, cost) is computed analytically in `helpers/`; the LLM
provider only writes suggestion/feedback text.
"""

from __future__ import annotations

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from api import api_router
from core.config import get_settings


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title="Kingen Aero API",
        version="0.1.0",
        description="Design → analyze → simulate → export for hobbyist aircraft.",
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    app.include_router(api_router)
    return app


app = create_app()
