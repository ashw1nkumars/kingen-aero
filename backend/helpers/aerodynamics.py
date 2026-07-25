"""Fast analytical aerodynamics per vehicle type.

Real-time, empirical/analytical models (no LLM, no CFD). Good enough to guide
design iteration; higher-fidelity CFD is a deferred offline path (see ROADMAP).

Returns a flat list of labelled metrics so the UI can render a table, plus
warnings. All inputs in the design's units (mm, g); SI is used internally.
"""

from __future__ import annotations

import math

from schemas.analysis import Aerodynamics, Metric
from schemas.common import VehicleType
from schemas.design import DroneGeometry, PlaneGeometry, RocketGeometry
from schemas.specification import SpecificationInput

G = 9.81  # m/s^2

# Plane assumptions (simple built-up model).
CL_MAX = 1.2
CD0 = 0.035  # parasitic drag coefficient (whole aircraft)
OSWALD_E = 0.8

# Drone / rocket assumptions.
FIGURE_OF_MERIT = 0.70  # rotor hover efficiency
ROCKET_CD = 0.55
ROCKET_BURN_S = 1.6  # default motor burn time when unknown


def _kmh(v_ms: float) -> float:
    return v_ms * 3.6


def _plane_aero(g: PlaneGeometry, mass_g: float, rho: float) -> Aerodynamics:
    w = (mass_g / 1000.0) * G  # weight, N
    s = (g.wingspan_mm / 1000.0) * (g.wing_chord_mm / 1000.0)  # wing area, m^2
    b = g.wingspan_mm / 1000.0
    ar = (b * b) / s if s > 0 else 0.0

    v_stall = math.sqrt(2 * w / (rho * s * CL_MAX)) if s > 0 else 0.0
    k = 1.0 / (math.pi * OSWALD_E * ar) if ar > 0 else 0.0
    ld_max = 0.5 * math.sqrt(math.pi * OSWALD_E * ar / CD0) if ar > 0 else 0.0
    cl_opt = math.sqrt(CD0 / k) if k > 0 else 0.0
    v_cruise = math.sqrt(2 * w / (rho * s * cl_opt)) if cl_opt > 0 else 0.0
    thrust_req_g = (w / ld_max) / G * 1000 if ld_max > 0 else 0.0
    wing_loading = mass_g / (s * 100.0) if s > 0 else 0.0  # g/dm^2

    metrics = [
        Metric(
            key="aspect_ratio",
            label="Aspect ratio",
            value=round(ar, 2),
            unit="",
            hint="Span^2 / area. Higher = more efficient, lower = more agile.",
        ),
        Metric(key="wing_area", label="Wing area", value=round(s * 10000, 1), unit="cm^2"),
        Metric(
            key="wing_loading",
            label="Wing loading",
            value=round(wing_loading, 1),
            unit="g/dm^2",
            good=wing_loading <= 80,
            hint="Under ~50 floats, over ~100 needs speed.",
        ),
        Metric(
            key="stall_speed",
            label="Stall speed",
            value=round(_kmh(v_stall), 1),
            unit="km/h",
            hint="Slowest speed that still flies.",
        ),
        Metric(
            key="cruise_speed",
            label="Best-glide speed",
            value=round(_kmh(v_cruise), 1),
            unit="km/h",
        ),
        Metric(
            key="ld_max", label="Max lift/drag", value=round(ld_max, 1), unit="", good=ld_max >= 8
        ),
        Metric(
            key="thrust_required",
            label="Cruise thrust",
            value=round(thrust_req_g, 0),
            unit="g",
            hint="Static thrust to hold best-glide cruise.",
        ),
    ]
    warnings = []
    if wing_loading > 120:
        warnings.append(
            "Very high wing loading: this will fly fast and land hot. Add wing area or shed weight."
        )
    if ar > 12:
        warnings.append("High aspect ratio: efficient but the wing is fragile in a hard landing.")
    if ar < 4:
        warnings.append("Low aspect ratio: draggy and inefficient. Consider a longer span.")
    summary = f"AR {ar:.1f} wing, stalls at {_kmh(v_stall):.0f} km/h, glides at L/D {ld_max:.0f}."
    return Aerodynamics(vehicle_type="plane", summary=summary, metrics=metrics, warnings=warnings)


def _drone_thrust_per_motor_g(g: DroneGeometry, spec: SpecificationInput) -> float:
    if spec.motor.max_thrust_g:
        return spec.motor.max_thrust_g
    # Rough empirical estimate: prop_in^2 * cells * k.
    return round(g.prop_diameter_in**2 * spec.battery.cells * 6.0, 0)


def _drone_aero(
    g: DroneGeometry, mass_g: float, spec: SpecificationInput, rho: float
) -> Aerodynamics:
    w = (mass_g / 1000.0) * G
    thrust_each = _drone_thrust_per_motor_g(g, spec)
    total_thrust_g = thrust_each * g.num_rotors
    twr = total_thrust_g / mass_g if mass_g > 0 else 0.0
    hover_throttle = min(100.0, (mass_g / total_thrust_g) * 100) if total_thrust_g > 0 else 100.0

    prop_r = (g.prop_diameter_in * 0.0254) / 2.0
    disk_area = math.pi * prop_r * prop_r * g.num_rotors
    disk_loading = w / disk_area if disk_area > 0 else 0.0  # N/m^2
    p_ideal = (w**1.5) / math.sqrt(2 * rho * disk_area) if disk_area > 0 else 0.0
    p_hover = p_ideal / FIGURE_OF_MERIT
    energy_wh = (spec.battery.capacity_mah / 1000.0) * spec.battery.voltage_v * 0.8
    endurance_min = (energy_wh / p_hover) * 60 if p_hover > 0 else 0.0

    metrics = [
        Metric(
            key="twr",
            label="Thrust-to-weight",
            value=round(twr, 2),
            unit=":1",
            good=twr >= 2.0,
            hint="Above 2:1 is lively; below 1.5:1 struggles.",
        ),
        Metric(
            key="hover_throttle",
            label="Hover throttle",
            value=round(hover_throttle, 0),
            unit="%",
            good=hover_throttle <= 55,
            hint="Lower leaves more headroom.",
        ),
        Metric(
            key="disk_loading", label="Disk loading", value=round(disk_loading, 1), unit="N/m^2"
        ),
        Metric(key="hover_power", label="Hover power", value=round(p_hover, 0), unit="W"),
        Metric(
            key="endurance",
            label="Hover endurance",
            value=round(endurance_min, 1),
            unit="min",
            hint="At 80% usable battery.",
        ),
        Metric(key="total_thrust", label="Total thrust", value=round(total_thrust_g, 0), unit="g"),
    ]
    warnings = []
    if twr < 1.5:
        warnings.append(
            "Thrust-to-weight below 1.5:1: the craft will barely climb. Lighten it or use stronger motors."
        )
    if hover_throttle > 60:
        warnings.append(
            "Hovering above 60% throttle leaves little control headroom for wind or maneuvers."
        )
    summary = f"{twr:.1f}:1 thrust-to-weight, ~{endurance_min:.0f} min hover."
    return Aerodynamics(vehicle_type="drone", summary=summary, metrics=metrics, warnings=warnings)


def _rocket_aero(
    g: RocketGeometry, mass_g: float, spec: SpecificationInput, rho: float
) -> Aerodynamics:
    thrust_g = spec.motor.max_thrust_g or 1500.0
    twr = thrust_g / mass_g if mass_g > 0 else 0.0
    d = g.body_diameter_mm / 1000.0
    area = math.pi * (d / 2) ** 2  # m^2
    mass_kg = mass_g / 1000.0
    f = (thrust_g / 1000.0) * G

    # Rough apogee: constant thrust boost (drag neglected) then drag-free coast.
    a_boost = f / mass_kg - G
    v_bo = max(0.0, a_boost * ROCKET_BURN_S)
    h_boost = max(0.0, 0.5 * a_boost * ROCKET_BURN_S**2)
    h_coast = (v_bo**2) / (2 * G) if v_bo > 0 else 0.0
    apogee = h_boost + h_coast

    metrics = [
        Metric(
            key="twr",
            label="Launch thrust-to-weight",
            value=round(twr, 1),
            unit=":1",
            good=twr >= 5.0,
            hint="Rule of thumb: at least 5:1 to leave the rail safely.",
        ),
        Metric(key="ref_area", label="Reference area", value=round(area * 10000, 1), unit="cm^2"),
        Metric(key="cd", label="Assumed drag coeff", value=ROCKET_CD, unit=""),
        Metric(
            key="burnout_speed", label="Est. burnout speed", value=round(_kmh(v_bo), 0), unit="km/h"
        ),
        Metric(
            key="apogee",
            label="Rough apogee",
            value=round(apogee, 0),
            unit="m",
            hint="Constant-thrust, drag-free estimate; treat as optimistic.",
        ),
    ]
    warnings = []
    if twr < 5:
        warnings.append(
            "Launch thrust-to-weight under 5:1 is risky off a short rail. Use a punchier motor."
        )
    summary = f"{twr:.0f}:1 launch thrust, rough apogee ~{apogee:.0f} m."
    return Aerodynamics(vehicle_type="rocket", summary=summary, metrics=metrics, warnings=warnings)


def compute_aerodynamics(
    vehicle_type: VehicleType,
    geometry: DroneGeometry | PlaneGeometry | RocketGeometry,
    total_mass_g: float,
    spec: SpecificationInput,
    air_density: float | None = None,
) -> Aerodynamics:
    rho = air_density or spec.air_density_kg_m3
    if total_mass_g <= 0:
        return Aerodynamics(
            vehicle_type=vehicle_type,
            summary="Add component masses to analyze.",
            metrics=[],
            warnings=["No mass defined yet."],
        )
    if vehicle_type == "plane" and isinstance(geometry, PlaneGeometry):
        return _plane_aero(geometry, total_mass_g, rho)
    if vehicle_type == "rocket" and isinstance(geometry, RocketGeometry):
        return _rocket_aero(geometry, total_mass_g, spec, rho)
    if isinstance(geometry, DroneGeometry):
        return _drone_aero(geometry, total_mass_g, spec, rho)
    return Aerodynamics(
        vehicle_type=vehicle_type,
        summary="Geometry does not match vehicle type.",
        metrics=[],
        warnings=[],
    )
