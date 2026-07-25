"""Recommend a base model (geometry + component layout) from build inputs.

Places components sensibly and lightly *solves* the balance so a fresh design
starts near-stable: for planes it positions the battery to hit a target static
margin; for rockets it adds nose ballast if needed to reach ~1.5 calibers.
"""

from __future__ import annotations

import math

from helpers.weight import plane_neutral_point_mm, rocket_cp_mm
from schemas.common import VehicleType
from schemas.design import (
    Component,
    DesignParams,
    DroneGeometry,
    PlaneGeometry,
    RocketGeometry,
)
from schemas.specification import SpecificationInput


def _drone_components(g: DroneGeometry, spec: SpecificationInput) -> list[Component]:
    comps = [
        Component(
            id="frame",
            label="Printed frame",
            mass_g=round(0.9 * g.arm_length_mm, 1),
            position_mm=(0, 0, 0),
        ),
        Component(
            id="battery", label="Battery", mass_g=spec.battery.mass_g, position_mm=(0, 0, -8)
        ),
        Component(id="fc", label="Flight controller", mass_g=15, position_mm=(0, 0, 10)),
    ]
    n = g.num_rotors
    for i in range(n):
        angle = 2 * math.pi * i / n + math.pi / n
        x = round(g.arm_length_mm * math.cos(angle), 1)
        y = round(g.arm_length_mm * math.sin(angle), 1)
        comps.append(
            Component(
                id=f"motor{i + 1}",
                label=f"Motor {i + 1}",
                mass_g=spec.motor.mass_g,
                position_mm=(x, y, 4),
            )
        )
        comps.append(
            Component(
                id=f"esc{i + 1}",
                label=f"ESC {i + 1}",
                mass_g=6,
                position_mm=(round(x * 0.5, 1), round(y * 0.5, 1), 2),
            )
        )
    if spec.payload_g > 0:
        comps.append(
            Component(id="payload", label="Payload", mass_g=spec.payload_g, position_mm=(0, 0, 0))
        )
    return comps


def _solve_movable_x(
    fixed: list[Component], m_move: float, target_x: float, lo: float, hi: float
) -> float:
    s_m = sum(c.mass_g for c in fixed) + m_move
    s_mx = sum(c.mass_g * c.position_mm[0] for c in fixed)
    x = (target_x * s_m - s_mx) / m_move if m_move > 0 else target_x
    return round(max(lo, min(hi, x)), 1)


def _plane_components(g: PlaneGeometry, spec: SpecificationInput) -> list[Component]:
    airframe = round(0.28 * g.wingspan_mm, 1)
    fixed = [
        Component(id="motor", label="Motor", mass_g=spec.motor.mass_g, position_mm=(25, 0, 0)),
        Component(
            id="frame",
            label="Airframe (printed)",
            mass_g=airframe,
            position_mm=(round(g.wing_le_from_nose_mm + g.wing_chord_mm * 0.4, 1), 0, 0),
        ),
        Component(
            id="rx",
            label="Receiver + servos",
            mass_g=25,
            position_mm=(round(g.wing_le_from_nose_mm, 1), 0, 0),
        ),
    ]
    if spec.payload_g > 0:
        fixed.append(
            Component(
                id="payload",
                label="Payload",
                mass_g=spec.payload_g,
                position_mm=(round(g.wing_le_from_nose_mm, 1), 0, 0),
            )
        )

    x_np, mac = plane_neutral_point_mm(g)
    target_cg = x_np - 0.10 * mac  # aim ~10% static margin
    battery_x = _solve_movable_x(
        fixed, spec.battery.mass_g, target_cg, 15, g.fuselage_length_mm - 60
    )
    battery = Component(
        id="battery", label="Battery", mass_g=spec.battery.mass_g, position_mm=(battery_x, 0, 0)
    )
    return [*fixed, battery]


def _rocket_components(g: RocketGeometry, spec: SpecificationInput) -> list[Component]:
    total_len = g.nose_length_mm + g.body_length_mm
    x_fin_le = total_len - g.fin_root_mm
    fixed = [
        Component(
            id="motor",
            label="Motor",
            mass_g=spec.motor.mass_g,
            position_mm=(round(total_len - 40, 1), 0, 0),
        ),
        Component(
            id="body",
            label="Body tube + nose (printed)",
            mass_g=round(0.12 * g.body_length_mm + 0.2 * g.nose_length_mm, 1),
            position_mm=(round(g.nose_length_mm + g.body_length_mm * 0.45, 1), 0, 0),
        ),
    ]
    if spec.payload_g > 0:
        fixed.append(
            Component(
                id="payload",
                label="Payload",
                mass_g=spec.payload_g,
                position_mm=(round(g.nose_length_mm * 0.6, 1), 0, 0),
            )
        )

    # Solve the avionics/recovery station to hit ~1.5 calibers of stability.
    cp = rocket_cp_mm(g)
    target_cg = cp - 1.5 * g.body_diameter_mm
    recovery_x = _solve_movable_x(fixed, 30.0, target_cg, g.nose_length_mm * 0.3, x_fin_le - 40)
    recovery = Component(
        id="recovery", label="Recovery + avionics", mass_g=30, position_mm=(recovery_x, 0, 0)
    )
    return [*fixed, recovery]


def build_base_model(vehicle_type: VehicleType, spec: SpecificationInput) -> DesignParams:
    if vehicle_type == "drone":
        g: DroneGeometry | PlaneGeometry | RocketGeometry = DroneGeometry()
        comps = _drone_components(g, spec)
    elif vehicle_type == "plane":
        g = PlaneGeometry()
        comps = _plane_components(g, spec)
    else:
        g = RocketGeometry()
        comps = _rocket_components(g, spec)
    return DesignParams(geometry=g, components=comps)
