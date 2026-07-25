from __future__ import annotations

from helpers.cost import estimate_cost
from helpers.materials import score_materials
from schemas.analysis import MaterialOut
from schemas.design import Component


def _mat(name, d, t, h, c, p):
    return MaterialOut(
        id=1,
        name=name,
        density_g_cm3=d,
        tensile_mpa=t,
        hdt_c=h,
        cost_per_kg=c,
        printability=p,
        notes="",
    )


_MATS = [
    _mat("PLA", 1.24, 50, 55, 20, "Very easy"),
    _mat("CF-Nylon", 1.15, 90, 120, 80, "Advanced (hardened nozzle)"),
]


def test_racing_use_case_prefers_specific_strength():
    scores = score_materials(_MATS, "racing lightweight")
    assert scores[0].name == "CF-Nylon"


def test_budget_use_case_prefers_cheap_easy():
    scores = score_materials(_MATS, "cheap prototype budget")
    assert scores[0].name == "PLA"


def test_cost_scales_with_density():
    comps = [Component(id="frame", label="Frame", mass_g=100, position_mm=(0, 0, 0))]
    pla = _mat("PLA", 1.24, 50, 55, 20, "Very easy")
    est = estimate_cost(comps, pla)
    assert abs(est.printed_mass_g - 100) < 0.1  # density ratio == 1
    assert est.filament_cost > 0 and est.print_time_h > 0

    denser = _mat("PC", 2.48, 65, 115, 45, "Advanced (hot)")  # 2x PLA density
    est2 = estimate_cost(comps, denser)
    assert abs(est2.printed_mass_g - 200) < 0.1
