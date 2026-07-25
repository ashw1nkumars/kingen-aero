"""Flag structural / aerodynamic weaknesses from geometry + balance."""

from __future__ import annotations

from schemas.analysis import WeightBalance
from schemas.common import VehicleType
from schemas.design import DroneGeometry, PlaneGeometry, RocketGeometry


def analyze_weaknesses(
    vehicle_type: VehicleType,
    geometry: DroneGeometry | PlaneGeometry | RocketGeometry,
    wb: WeightBalance,
) -> list[str]:
    out: list[str] = []

    if isinstance(geometry, PlaneGeometry):
        ar = geometry.wingspan_mm / geometry.wing_chord_mm
        if ar > 13:
            out.append("Very high wing aspect ratio: efficient but fragile. Reinforce the spar.")
        slenderness = geometry.fuselage_length_mm / geometry.fuselage_diameter_mm
        if slenderness > 16:
            out.append(
                "Long, slender fuselage: prone to bending. Consider a boom or larger diameter."
            )
        wing_area = geometry.wingspan_mm * geometry.wing_chord_mm
        tail_area = geometry.tail_span_mm * geometry.tail_chord_mm
        if tail_area < 0.08 * wing_area:
            out.append("Small tail relative to the wing: pitch authority may be weak.")
    elif isinstance(geometry, RocketGeometry):
        slenderness = (
            geometry.nose_length_mm + geometry.body_length_mm
        ) / geometry.body_diameter_mm
        if slenderness > 20:
            out.append("Very slender airframe: watch for body bending and rod whip on launch.")
        if geometry.fin_span_mm < 0.5 * geometry.body_diameter_mm:
            out.append("Small fins for the body diameter: stability margin may be marginal.")
    elif isinstance(geometry, DroneGeometry):
        if geometry.arm_length_mm > 180:
            out.append("Long arms increase leverage and flex. Use thicker or carbon arms.")

    if wb.stability.label not in ("unknown",) and not wb.stability.ok:
        out.append(
            f"Balance is {wb.stability.label}: aim for {wb.stability.target} "
            f"(currently {wb.stability.value})."
        )
    return out
