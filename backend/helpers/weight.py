"""Weight & balance: total mass, center of gravity, and a stability metric.

Stability is geometry-based (no airspeed needed), so it belongs with balance:
  - plane  -> longitudinal static margin from the neutral point,
  - rocket -> stability caliber from the Barrowman center of pressure,
  - drone  -> center-of-gravity offset from the rotor centroid.

All lengths are millimetres in the design's coordinate frame (see
schemas/design.py). Pure functions — no I/O.
"""

from __future__ import annotations

import math

from schemas.analysis import ComponentMass, Stability, WeightBalance
from schemas.common import VehicleType
from schemas.design import Component, DroneGeometry, PlaneGeometry, RocketGeometry


def _finite_wing_slope(aspect_ratio: float) -> float:
    """Lift-curve slope (per rad) of a finite wing (Helmbold / Prandtl form)."""
    return 2 * math.pi * aspect_ratio / (aspect_ratio + 2)


def plane_neutral_point_mm(g: PlaneGeometry) -> tuple[float, float]:
    """Return (neutral-point station, MAC) in mm for a wing + horizontal tail."""
    mac = g.wing_chord_mm
    x_ac_w = g.wing_le_from_nose_mm + 0.25 * mac
    s_w = g.wingspan_mm * g.wing_chord_mm
    ar_w = g.wingspan_mm / g.wing_chord_mm
    a_w = _finite_wing_slope(ar_w)

    s_t = g.tail_span_mm * g.tail_chord_mm
    ar_t = g.tail_span_mm / g.tail_chord_mm
    a_t = _finite_wing_slope(ar_t)
    x_ac_t = g.tail_le_from_nose_mm + 0.25 * g.tail_chord_mm

    l_t = x_ac_t - x_ac_w
    v_h = (s_t * l_t) / (s_w * mac)  # horizontal-tail volume coefficient
    de_da = 0.35  # downwash gradient (typical)
    x_np = x_ac_w + v_h * (a_t / a_w) * (1 - de_da) * mac
    return x_np, mac


def rocket_cp_mm(g: RocketGeometry) -> float:
    """Center-of-pressure station (mm from nose tip) via Barrowman equations."""
    d = g.body_diameter_mm
    r = d / 2.0

    # Nose (ogive): normal-force coefficient 2, CP at ~0.466 * length.
    cn_nose = 2.0
    x_nose = 0.466 * g.nose_length_mm

    # Fins.
    n = g.num_fins
    cr, ct, s, xr = g.fin_root_mm, g.fin_tip_mm, g.fin_span_mm, g.fin_sweep_mm
    lf = math.sqrt(s**2 + (xr + ct / 2 - cr / 2) ** 2)  # mid-chord line length
    k_fb = 1 + r / (s + r)  # fin-body interference factor
    cn_fins = k_fb * (4 * n * (s / d) ** 2) / (1 + math.sqrt(1 + (2 * lf / (cr + ct)) ** 2))

    x_fin_le = g.nose_length_mm + g.body_length_mm - cr  # fins at the tail
    x_fins = (
        x_fin_le
        + (xr * (cr + 2 * ct)) / (3 * (cr + ct))
        + (1 / 6) * ((cr + ct) - (cr * ct) / (cr + ct))
    )

    return (cn_nose * x_nose + cn_fins * x_fins) / (cn_nose + cn_fins)


def _plane_stability(g: PlaneGeometry, cg_x: float) -> Stability:
    x_np, mac = plane_neutral_point_mm(g)
    sm = (x_np - cg_x) / mac * 100
    if 6 <= sm <= 18:
        label, ok = "stable", True
    elif 0 <= sm < 6 or 18 < sm <= 35:
        label, ok = "marginal", False
    else:
        label, ok = "unstable", False
    notes = []
    if sm < 0:
        notes.append(
            "CG is behind the neutral point: the aircraft is longitudinally unstable. Move mass forward."
        )
    elif sm < 6:
        notes.append(
            "Low static margin: responsive but twitchy. Nudge the CG forward for calmer handling."
        )
    elif sm > 18:
        notes.append(
            "High static margin: very stable but sluggish and elevator-heavy. Move the CG aft a little."
        )
    return Stability(
        metric="static_margin_pct",
        value=round(sm, 1),
        label=label,
        ok=ok,
        target="5-15% MAC",
        reference_mm=round(x_np, 1),
        notes=notes,
    )


def _rocket_stability(g: RocketGeometry, cg_x: float) -> Stability:
    cp = rocket_cp_mm(g)
    caliber = (cp - cg_x) / g.body_diameter_mm
    if 1.0 <= caliber <= 2.0:
        label, ok = "stable", True
    elif 0.5 <= caliber < 1.0 or 2.0 < caliber <= 3.0:
        label, ok = "marginal", False
    else:
        label, ok = "unstable", False
    notes = []
    if caliber < 0.5:
        notes.append(
            "CG is at or behind the CP: the rocket will tumble. Add nose weight or larger fins."
        )
    elif caliber > 3.0:
        notes.append(
            "Over-stable: the rocket will weathercock hard into wind. Reduce fin size or nose weight."
        )
    return Stability(
        metric="stability_caliber",
        value=round(caliber, 2),
        label=label,
        ok=ok,
        target="1-2 calibers",
        reference_mm=round(cp, 1),
        notes=notes,
    )


def _drone_stability(g: DroneGeometry, cg: tuple[float, float, float]) -> Stability:
    offset = math.hypot(cg[0], cg[1])
    threshold = 0.05 * g.arm_length_mm
    if offset <= threshold:
        label, ok = "stable", True
    elif offset <= 2 * threshold:
        label, ok = "marginal", False
    else:
        label, ok = "unstable", False
    notes = []
    if offset > threshold:
        notes.append(
            "CG is off-center; the flight controller will fight a constant tilt. Rebalance the payload/battery."
        )
    if cg[2] > 0:
        notes.append(
            "CG sits above the rotor plane, which reduces passive stability. Mount the battery lower."
        )
    return Stability(
        metric="cg_offset_mm",
        value=round(offset, 2),
        label=label,
        ok=ok,
        target=f"< {threshold:.0f} mm from center",
        reference_mm=0.0,
        notes=notes,
    )


def upload_stability(cg_mm: tuple[float, float, float], bbox_mm: list[float]) -> Stability:
    """Orientation-agnostic balance for imported meshes.

    A parametric static margin / caliber is meaningless for an arbitrary mesh
    (no wing/tail/fin decomposition, unknown orientation). Instead report how
    far the center of gravity sits from the model's geometric center, as a
    fraction of its size - a real, honest balance property.
    """
    half = (max(bbox_mm) / 2.0) if bbox_mm else 1.0
    half = half or 1.0
    offset = math.sqrt(cg_mm[0] ** 2 + cg_mm[1] ** 2 + cg_mm[2] ** 2)
    pct = offset / half * 100.0
    if pct <= 15:
        label, ok = "balanced", True
    elif pct <= 30:
        label, ok = "slightly off", False
    else:
        label, ok = "unbalanced", False
    notes = []
    if pct > 15:
        notes.append("The center of gravity is offset from the model center; add ballast or reposition heavy parts.")
    return Stability(
        metric="cg_offset_pct",
        value=round(pct, 1),
        label=label,
        ok=ok,
        target="< 15% of model size",
        reference_mm=None,
        notes=notes,
    )


def compute_weight_balance(
    vehicle_type: VehicleType,
    geometry: DroneGeometry | PlaneGeometry | RocketGeometry,
    components: list[Component],
) -> WeightBalance:
    total = sum(c.mass_g for c in components)
    if total <= 0:
        return WeightBalance(
            total_mass_g=0.0,
            cg_mm=(0.0, 0.0, 0.0),
            components=[],
            stability=Stability(
                metric="none",
                value=0.0,
                label="unknown",
                ok=False,
                target="add components with mass",
                notes=["No component masses defined yet."],
            ),
        )

    cg = tuple(sum(c.mass_g * c.position_mm[axis] for c in components) / total for axis in range(3))
    comp_masses = [
        ComponentMass(id=c.id, label=c.label, mass_g=c.mass_g, fraction=c.mass_g / total)
        for c in components
    ]

    if vehicle_type == "plane" and isinstance(geometry, PlaneGeometry):
        stability = _plane_stability(geometry, cg[0])
    elif vehicle_type == "rocket" and isinstance(geometry, RocketGeometry):
        stability = _rocket_stability(geometry, cg[0])
    elif isinstance(geometry, DroneGeometry):
        stability = _drone_stability(geometry, cg)
    else:  # geometry/type mismatch
        stability = Stability(
            metric="none",
            value=0.0,
            label="unknown",
            ok=False,
            target="n/a",
            notes=["Geometry does not match vehicle type."],
        )

    return WeightBalance(
        total_mass_g=round(total, 2),
        cg_mm=(round(cg[0], 2), round(cg[1], 2), round(cg[2], 2)),
        components=comp_masses,
        stability=stability,
    )
