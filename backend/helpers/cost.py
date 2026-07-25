"""Estimate filament cost + print time for the printed parts of a design.

Uses the design's printed-structure component mass (seeded at PLA density) and
rescales to the chosen material's density. Advisory estimate, not a slicer.
"""

from __future__ import annotations

from schemas.analysis import CostEstimate, MaterialOut
from schemas.design import Component

# Component ids that represent printed structure (see services/recommendation.py).
_PRINTED_IDS = {"frame", "airframe", "body"}
_PLA_DENSITY = 1.24  # baseline masses were estimated at PLA density
_FLOW_G_PER_H = 48.0  # typical FDM throughput for structural parts


def estimate_cost(components: list[Component], material: MaterialOut) -> CostEstimate:
    baseline = sum(c.mass_g for c in components if c.id in _PRINTED_IDS)
    if baseline <= 0:
        # fall back to a fraction of total mass if nothing is tagged as printed
        baseline = 0.4 * sum(c.mass_g for c in components)

    mass = baseline * (material.density_g_cm3 / _PLA_DENSITY)
    cost = mass / 1000.0 * material.cost_per_kg
    time_h = mass / _FLOW_G_PER_H
    return CostEstimate(
        material=material.name,
        printed_mass_g=round(mass, 1),
        filament_cost=round(cost, 2),
        print_time_h=round(time_h, 2),
        note=f"Printed structure only, scaled to {material.name} density. Excludes brim/supports/waste.",
    )
