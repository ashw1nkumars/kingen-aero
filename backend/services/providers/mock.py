"""Deterministic offline provider.

Keyed off the ``TASK: <name>`` marker that every system prompt in
``prompts.py`` starts with. Real models treat that first line as harmless
context; the mock uses it to branch. This is what lets the whole app run with
zero configuration and keeps CI fully deterministic.
"""

from __future__ import annotations

_SUGGEST = """Based on your inputs, a compact, symmetric layout is a solid starting point. Keep the heaviest component (the battery) centered and low so the center of gravity sits near the geometric/aerodynamic center. Size the lifting surfaces (or rotor disc) for a thrust-to-weight margin of at least 2:1 for agile flight, and leave 15-20% mass headroom for wiring, fasteners and glue you haven't accounted for yet. Start conservative on structure, then lighten once the design is validated."""

_FEEDBACK = """A few things worth checking on this design:
- Balance: confirm the center of gravity falls inside the recommended window; shift the battery fore/aft rather than adding ballast.
- Structure: the most load-bearing joints should print with the layer lines across the load path, not along it - reorient or add walls there.
- Margins: verify the thrust/lift margin at your target all-up weight, including payload, before committing to a print.
- Iterate cheaply: change one parameter at a time and re-run the analysis so you can attribute each performance change to a single cause."""

_EXPLAIN = """Here's what the numbers mean in plain terms: the balance figure tells you whether the craft will sit level and be controllable - inside the green band is stable, outside it will be twitchy or unflyable. The aerodynamic figures describe how efficiently it moves through the air and the slowest speed at which it still flies. The wind envelope is the practical limit: below the stated speed it holds position/attitude comfortably; above it you risk loss of control. Treat these as fast estimates for iterating - not certified flight data."""


class MockProvider:
    name = "mock"

    def complete(self, system: str, user: str) -> str:
        task = ""
        if system:
            first = system.splitlines()[0]
            task = first.replace("TASK:", "").strip().lower()
        if task == "suggest":
            return _SUGGEST
        if task == "feedback":
            return _FEEDBACK
        if task == "explain":
            return _EXPLAIN
        return _EXPLAIN
