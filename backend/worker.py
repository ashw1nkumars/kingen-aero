"""Celery app for heavy / async simulation work.

Tasks are registered in later milestones (e.g. ``services.simulation``); for now
this gives the compose ``worker`` service a valid app to run.
"""

from __future__ import annotations

from celery import Celery

from core.config import get_settings

_settings = get_settings()

celery_app = Celery(
    "kingen_aero",
    broker=_settings.broker,
    backend=_settings.backend,
)
celery_app.conf.update(
    task_serializer="json",
    result_serializer="json",
    accept_content=["json"],
    task_time_limit=300,
    worker_prefetch_multiplier=1,
    # imports=("services.simulation",),  # wired in M3
)
