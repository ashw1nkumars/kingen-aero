"""Rank printable materials against a use case.

Scores each material on specific strength, heat resistance, cost and
printability, weighted by the intended use. Pure function over MaterialOut rows.
"""

from __future__ import annotations

from schemas.analysis import MaterialOut, MaterialScore

_PRINTABILITY_RANK = {
    "Very easy": 1.0,
    "Easy": 0.85,
    "Moderate (slow)": 0.6,
    "Moderate (enclosure)": 0.55,
    "Moderate (hardened nozzle)": 0.5,
    "Advanced (dry, hot)": 0.35,
    "Advanced (hot)": 0.3,
    "Advanced (hardened nozzle)": 0.3,
}


def _weights(use_case: str) -> dict[str, float]:
    uc = use_case.lower()
    if any(k in uc for k in ("race", "racing", "light", "speed", "freestyle")):
        return {"strength": 0.45, "temp": 0.10, "cost": 0.20, "print": 0.25}
    if any(k in uc for k in ("outdoor", "durable", "tough", "cargo", "heavy", "payload")):
        return {"strength": 0.35, "temp": 0.30, "cost": 0.15, "print": 0.20}
    if any(k in uc for k in ("proto", "prototype", "cheap", "learn", "budget", "test")):
        return {"strength": 0.15, "temp": 0.10, "cost": 0.45, "print": 0.30}
    return {"strength": 0.30, "temp": 0.20, "cost": 0.25, "print": 0.25}


def _norm(x: float, lo: float, hi: float) -> float:
    return 0.5 if hi == lo else (x - lo) / (hi - lo)


def _rationale(m: MaterialOut, strongest: str) -> str:
    bits = {
        "strength": f"strong for its weight ({m.tensile_mpa:.0f} MPa at {m.density_g_cm3:.2f} g/cm3)",
        "temp": f"handles heat well ({m.hdt_c:.0f} C)",
        "cost": f"inexpensive ({m.cost_per_kg:.0f}/kg)",
        "print": f"easy to print ({m.printability.lower()})",
    }
    return f"{m.name}: {bits[strongest]}."


def score_materials(materials: list[MaterialOut], use_case: str) -> list[MaterialScore]:
    if not materials:
        return []
    w = _weights(use_case)
    spec_strength = [m.tensile_mpa / m.density_g_cm3 for m in materials]
    ss_lo, ss_hi = min(spec_strength), max(spec_strength)
    t_lo, t_hi = min(m.hdt_c for m in materials), max(m.hdt_c for m in materials)
    c_lo, c_hi = min(m.cost_per_kg for m in materials), max(m.cost_per_kg for m in materials)

    scored: list[MaterialScore] = []
    for m in materials:
        ss = _norm(m.tensile_mpa / m.density_g_cm3, ss_lo, ss_hi)
        tp = _norm(m.hdt_c, t_lo, t_hi)
        cost = 1 - _norm(m.cost_per_kg, c_lo, c_hi)
        pr = _PRINTABILITY_RANK.get(m.printability, 0.5)
        parts = {
            "strength": w["strength"] * ss,
            "temp": w["temp"] * tp,
            "cost": w["cost"] * cost,
            "print": w["print"] * pr,
        }
        score = 100 * sum(parts.values())
        strongest = max(parts, key=lambda k: parts[k])
        scored.append(
            MaterialScore(name=m.name, score=round(score, 1), rationale=_rationale(m, strongest))
        )
    scored.sort(key=lambda s: s.score, reverse=True)
    return scored
