"""Prompt builders for the LLM text tasks.

Every system prompt starts with a ``TASK: <name>`` line. Real models treat it
as context; the offline mock branches on it (see ``mock.py``).
"""

from __future__ import annotations

import json
from typing import Any

_STYLE = (
    "You are an assistant for hobbyist aircraft designers (drones, model rockets, "
    "RC planes). Be concise, concrete and practical. Never invent numbers - reason "
    "only from the data given. Plain text, no markdown headers."
)


def suggest_prompt(vehicle_type: str, specs: dict[str, Any]) -> tuple[str, str]:
    system = f"TASK: suggest\n{_STYLE}"
    user = (
        f"Vehicle type: {vehicle_type}\n"
        f"Build inputs:\n{json.dumps(specs, indent=2)}\n\n"
        "Suggest a sensible base configuration and the 2-3 choices that matter most."
    )
    return system, user


def feedback_prompt(analysis: dict[str, Any]) -> tuple[str, str]:
    system = f"TASK: feedback\n{_STYLE}"
    user = (
        f"Analysis results:\n{json.dumps(analysis, indent=2)}\n\n"
        "Give actionable feedback: what's wrong or risky, and the specific change to make."
    )
    return system, user


def explain_prompt(analysis: dict[str, Any]) -> tuple[str, str]:
    system = f"TASK: explain\n{_STYLE}"
    user = (
        f"Analysis results:\n{json.dumps(analysis, indent=2)}\n\n"
        "Explain, in plain language, what these numbers mean for how the craft will fly."
    )
    return system, user
