"""Bundle a full analysis (weight/balance + aero + recommendations + cost).

Pure over already-loaded reference data (materials + their baseline print
settings), so the DB query stays in the router.
"""

from __future__ import annotations

from helpers.aerodynamics import compute_aerodynamics
from helpers.cost import estimate_cost
from helpers.materials import score_materials
from helpers.printing import recommend_settings
from helpers.weaknesses import analyze_weaknesses
from helpers.weight import compute_weight_balance, upload_stability
from helpers.wind import compute_wind_envelope
from schemas.analysis import AnalysisFull, MaterialOut
from schemas.common import VehicleType
from schemas.design import DesignParams
from schemas.specification import SpecificationInput


def build_full_analysis(
    vehicle_type: VehicleType,
    params: DesignParams,
    spec: SpecificationInput,
    materials: list[MaterialOut],
    baselines: dict[str, dict],
    material_name: str | None = None,
) -> AnalysisFull:
    wb = compute_weight_balance(vehicle_type, params.geometry, params.components)
    if params.source == "upload" and params.mesh is not None:
        wb.stability = upload_stability(wb.cg_mm, params.mesh.bbox_mm)
    aero = compute_aerodynamics(vehicle_type, params.geometry, wb.total_mass_g, spec)
    wind = compute_wind_envelope(
        vehicle_type, params.geometry, wb.total_mass_g, spec, wb.stability.value
    )
    weaknesses = analyze_weaknesses(vehicle_type, params.geometry, wb)

    scores = score_materials(materials, spec.use_case)
    by_name = {m.name: m for m in materials}
    recommended = None
    if material_name and material_name in by_name:
        recommended = by_name[material_name]
    elif scores:
        recommended = by_name.get(scores[0].name)

    print_settings = None
    cost = None
    if recommended is not None:
        baseline = baselines.get(recommended.name)
        print_settings = recommend_settings(recommended, baseline, vehicle_type, spec.use_case)
        cost = estimate_cost(params.components, recommended)

    return AnalysisFull(
        weight_balance=wb,
        aerodynamics=aero,
        wind=wind,
        weaknesses=weaknesses,
        materials=scores,
        recommended_material=recommended,
        print_settings=print_settings,
        cost=cost,
    )
