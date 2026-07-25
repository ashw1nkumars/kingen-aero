"""Wind operating-envelope (Phase 1: numeric limits).

Reports how much wind a design can take before it becomes hard to control:
  - plane: penetration (headwind) + crosswind + gust limits,
  - drone: hold-position wind from the tilt the rotors can trade for drag,
  - rocket: safe launch wind from thrust-off-the-rail vs weathercocking.

Fast analytical estimates for iteration, not certified limits. Pure functions.
"""

from __future__ import annotations

import math

from helpers.aerodynamics import CD0, CL_MAX, OSWALD_E, G
from schemas.analysis import WindCondition, WindEnvelope, WindLimit
from schemas.common import VehicleType
from schemas.design import DroneGeometry, PlaneGeometry, RocketGeometry
from schemas.specification import SpecificationInput

DRONE_CD = 1.1  # bluff-body drag for a frame in wind
_KMH = 3.6


def _limit(label: str, v_ms: float, hint: str = "") -> WindLimit:
    return WindLimit(
        label=label, value_ms=round(v_ms, 1), value_kmh=round(v_ms * _KMH, 0), hint=hint
    )


def _plane_wind(g: PlaneGeometry, mass_g: float, rho: float) -> WindEnvelope:
    w = (mass_g / 1000.0) * G
    s = (g.wingspan_mm / 1000.0) * (g.wing_chord_mm / 1000.0)
    ar = g.wingspan_mm / g.wing_chord_mm
    v_stall = math.sqrt(2 * w / (rho * s * CL_MAX))
    k = 1.0 / (math.pi * OSWALD_E * ar)
    cl_opt = math.sqrt(CD0 / k)
    v_cruise = math.sqrt(2 * w / (rho * s * cl_opt))
    wing_loading = mass_g / (s * 100.0)  # g/dm^2

    recommended = 0.40 * v_cruise
    marginal = 0.70 * v_cruise
    crosswind = 0.35 * v_stall
    gust = max(2.0, min(12.0, wing_loading / 12.0))

    limits = [
        _limit("Comfortable headwind", recommended, "Easy to penetrate and make progress upwind."),
        _limit(
            "Max penetrable wind",
            marginal,
            "Near the airspeed where you can no longer push upwind.",
        ),
        _limit(
            "Crosswind on landing",
            crosswind,
            "Sideways component the airframe can absorb on touchdown.",
        ),
        _limit("Gust tolerance", gust, "Higher wing loading rides gusts better."),
    ]
    conditions = [
        WindCondition(situation="Calm to light breeze", verdict="ok"),
        WindCondition(situation=f"Steady wind up to {marginal * _KMH:.0f} km/h", verdict="caution"),
        WindCondition(situation="Strong / gusty beyond that", verdict="risk"),
    ]
    notes = []
    if wing_loading < 40:
        notes.append(
            "Light wing loading floats nicely in calm air but gets tossed around in gusts."
        )
    summary = (
        f"Comfortable up to {recommended * _KMH:.0f} km/h wind; "
        f"marginal to {marginal * _KMH:.0f} km/h; hard to penetrate beyond."
    )
    return WindEnvelope(
        vehicle_type="plane",
        recommended_max_wind_ms=round(recommended, 1),
        marginal_max_wind_ms=round(marginal, 1),
        summary=summary,
        limits=limits,
        conditions=conditions,
        notes=notes,
    )


def _drone_frontal_area_m2(g: DroneGeometry) -> float:
    body = (g.body_width_mm * g.body_height_mm) / 1e6
    arms = g.num_rotors * (g.arm_length_mm * 10.0) / 1e6  # arms ~10 mm tall
    return body + 0.5 * arms  # arms are partly edge-on to any given wind


def _drone_wind(
    g: DroneGeometry, mass_g: float, spec: SpecificationInput, rho: float
) -> WindEnvelope:
    w = (mass_g / 1000.0) * G
    area = _drone_frontal_area_m2(g)

    def wind_at_tilt(deg: float) -> float:
        drag_needed = w * math.tan(math.radians(deg))
        return math.sqrt(2 * drag_needed / (rho * DRONE_CD * area)) if area > 0 else 0.0

    recommended = wind_at_tilt(25)
    marginal = wind_at_tilt(40)

    # Trim by thrust headroom: hovering hot leaves little to fight wind.
    if spec.motor.max_thrust_g:
        twr = (spec.motor.max_thrust_g * g.num_rotors) / mass_g if mass_g > 0 else 0.0
        if twr < 2.0:
            factor = max(0.5, twr / 2.0)
            recommended *= factor
            marginal *= factor

    limits = [
        _limit(
            "Hold-position wind",
            recommended,
            "Steady wind it can lean into and still hold station (~25 deg tilt).",
        ),
        _limit(
            "Max controllable wind",
            marginal,
            "Near the tilt/thrust limit (~40 deg); position drifts.",
        ),
    ]
    conditions = [
        WindCondition(situation="Hover and gentle cruise", verdict="ok"),
        WindCondition(situation=f"Windy up to {marginal * _KMH:.0f} km/h", verdict="caution"),
        WindCondition(situation="Gusty beyond that (fly-away risk)", verdict="risk"),
    ]
    summary = (
        f"Holds position up to about {recommended * _KMH:.0f} km/h wind; "
        f"controllable to {marginal * _KMH:.0f} km/h."
    )
    return WindEnvelope(
        vehicle_type="drone",
        recommended_max_wind_ms=round(recommended, 1),
        marginal_max_wind_ms=round(marginal, 1),
        summary=summary,
        limits=limits,
        conditions=conditions,
        notes=[],
    )


def _rocket_wind(mass_g: float, spec: SpecificationInput, caliber: float) -> WindEnvelope:
    thrust_g = spec.motor.max_thrust_g or 1500.0
    twr = thrust_g / mass_g if mass_g > 0 else 0.0
    # More thrust = leaves the rail faster (less wind cocking); higher caliber
    # = weathercocks harder into wind.
    twr_factor = max(0.5, min(1.6, twr / 8.0))
    cal_factor = max(0.5, min(1.3, 1.5 / caliber)) if caliber > 0 else 1.0
    recommended = 6.0 * twr_factor * cal_factor  # m/s
    marginal = recommended * 1.6

    limits = [
        _limit(
            "Recommended launch wind",
            recommended,
            "Below this, drift and weathercocking stay manageable.",
        ),
        _limit("Max launch wind", marginal, "Above this, expect significant downwind drift."),
    ]
    conditions = [
        WindCondition(situation="Calm morning launch window", verdict="ok"),
        WindCondition(situation=f"Breezy up to {marginal * _KMH:.0f} km/h", verdict="caution"),
        WindCondition(situation="Windy beyond that (weathercocks hard)", verdict="risk"),
    ]
    notes = []
    if caliber > 2.5:
        notes.append(
            "Over-stable: it will turn sharply into wind and fly downrange. Reduce fins or nose weight."
        )
    summary = f"Launch below ~{recommended * _KMH:.0f} km/h wind; risky beyond ~{marginal * _KMH:.0f} km/h."
    return WindEnvelope(
        vehicle_type="rocket",
        recommended_max_wind_ms=round(recommended, 1),
        marginal_max_wind_ms=round(marginal, 1),
        summary=summary,
        limits=limits,
        conditions=conditions,
        notes=notes,
    )


def compute_wind_envelope(
    vehicle_type: VehicleType,
    geometry: DroneGeometry | PlaneGeometry | RocketGeometry,
    mass_g: float,
    spec: SpecificationInput,
    stability_value: float,
) -> WindEnvelope | None:
    if mass_g <= 0:
        return None
    rho = spec.air_density_kg_m3
    if vehicle_type == "plane" and isinstance(geometry, PlaneGeometry):
        return _plane_wind(geometry, mass_g, rho)
    if vehicle_type == "rocket" and isinstance(geometry, RocketGeometry):
        return _rocket_wind(mass_g, spec, stability_value)
    if isinstance(geometry, DroneGeometry):
        return _drone_wind(geometry, mass_g, spec, rho)
    return None
