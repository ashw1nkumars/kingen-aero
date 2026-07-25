"""LLM design advisor.

Turns the analytical results into plain-language feedback + an explanation via
the configured BYO provider. The LLM only writes text; all numbers come from
the analytical engine. Provider errors degrade gracefully to a message.
"""

from __future__ import annotations

from typing import Any

from helpers.aerodynamics import compute_aerodynamics
from helpers.weaknesses import analyze_weaknesses
from helpers.weight import compute_weight_balance, upload_stability
from helpers.wind import compute_wind_envelope
from schemas.common import VehicleType
from schemas.design import DesignParams
from schemas.specification import SpecificationInput
from services.providers import get_provider, get_provider_by_name
from services.providers.prompts import explain_prompt, feedback_prompt


def _analysis_summary(
    vehicle_type: VehicleType, params: DesignParams, spec: SpecificationInput
) -> dict[str, Any]:
    wb = compute_weight_balance(vehicle_type, params.geometry, params.components)
    if params.source == "upload" and params.mesh is not None:
        wb.stability = upload_stability(wb.cg_mm, params.mesh.bbox_mm)
    aero = compute_aerodynamics(vehicle_type, params.geometry, wb.total_mass_g, spec)
    wind = compute_wind_envelope(
        vehicle_type, params.geometry, wb.total_mass_g, spec, wb.stability.value
    )
    return {
        "vehicle_type": vehicle_type,
        "total_mass_g": wb.total_mass_g,
        "cg_mm": wb.cg_mm,
        "stability": {
            "metric": wb.stability.metric,
            "value": wb.stability.value,
            "label": wb.stability.label,
            "target": wb.stability.target,
        },
        "aerodynamics": {m.key: m.value for m in aero.metrics},
        "aero_warnings": aero.warnings,
        "wind": None
        if wind is None
        else {
            "recommended_max_wind_ms": wind.recommended_max_wind_ms,
            "marginal_max_wind_ms": wind.marginal_max_wind_ms,
        },
        "weaknesses": analyze_weaknesses(vehicle_type, params.geometry, wb),
    }


def build_advice(
    vehicle_type: VehicleType,
    params: DesignParams,
    spec: SpecificationInput,
    provider_name: str | None = None,
) -> dict[str, str]:
    summary = _analysis_summary(vehicle_type, params, spec)
    provider = get_provider_by_name(provider_name) if provider_name else get_provider()
    try:
        sys_f, usr_f = feedback_prompt(summary)
        sys_e, usr_e = explain_prompt(summary)
        feedback = provider.complete(sys_f, usr_f).strip()
        explanation = provider.complete(sys_e, usr_e).strip()
    except Exception as exc:  # network / auth / provider errors degrade gracefully
        return {
            "provider": provider.name,
            "feedback": f"The design advisor is unavailable right now ({type(exc).__name__}). The numeric analysis above is unaffected.",
            "explanation": "",
        }
    return {"provider": provider.name, "feedback": feedback, "explanation": explanation}
