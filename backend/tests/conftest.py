"""Test defaults: force the offline mock provider so tests need no keys/services."""

from __future__ import annotations

import os

os.environ.setdefault("LLM_PROVIDER", "mock")
