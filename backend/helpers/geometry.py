"""Parametric mesh builders (trimesh) + analytic solid volume.

Builds a single ``trimesh.Trimesh`` representing the printable structure of a
design, used for STL/3MF export and for mesh stats. The 3D viewer builds its own
matching meshes client-side for interactivity. Analytic primitive volume is
computed separately (reliable regardless of mesh watertightness) for cost.
"""

from __future__ import annotations

import math

import numpy as np
import trimesh
from trimesh import transformations as tf

from schemas.design import DroneGeometry, PlaneGeometry, RocketGeometry

Geometry = DroneGeometry | PlaneGeometry | RocketGeometry


def _box(lx: float, ly: float, lz: float, translate=(0, 0, 0)) -> trimesh.Trimesh:
    m = trimesh.creation.box(extents=(lx, ly, lz))
    m.apply_translation(translate)
    return m


def _cylinder(
    radius: float, height: float, axis: str = "z", translate=(0, 0, 0)
) -> trimesh.Trimesh:
    m = trimesh.creation.cylinder(radius=radius, height=height, sections=48)
    if axis == "x":
        m.apply_transform(tf.rotation_matrix(math.pi / 2, (0, 1, 0)))
    elif axis == "y":
        m.apply_transform(tf.rotation_matrix(math.pi / 2, (1, 0, 0)))
    m.apply_translation(translate)
    return m


def _cone(radius: float, height: float, translate=(0, 0, 0)) -> trimesh.Trimesh:
    m = trimesh.creation.cone(radius=radius, height=height, sections=48)
    m.apply_translation(translate)
    return m


# ── Drone ────────────────────────────────────────────────────────────────────
def _drone_mesh(g: DroneGeometry) -> trimesh.Trimesh:
    parts = [_box(g.body_length_mm, g.body_width_mm, g.body_height_mm)]
    arm_w, arm_h = 10.0, 6.0
    for i in range(g.num_rotors):
        angle = 2 * math.pi * i / g.num_rotors + math.pi / g.num_rotors
        arm = _box(g.arm_length_mm, arm_w, arm_h, translate=(g.arm_length_mm / 2, 0, 0))
        arm.apply_transform(tf.rotation_matrix(angle, (0, 0, 1)))
        parts.append(arm)
        hub_x = g.arm_length_mm * math.cos(angle)
        hub_y = g.arm_length_mm * math.sin(angle)
        parts.append(_cylinder(9.0, 12.0, axis="z", translate=(hub_x, hub_y, 4)))
    return trimesh.util.concatenate(parts)


# ── Plane ────────────────────────────────────────────────────────────────────
def _plane_mesh(g: PlaneGeometry) -> trimesh.Trimesh:
    half = g.fuselage_length_mm / 2.0
    # nose at +x; station s from nose maps to x = half - s
    fuse = _cylinder(g.fuselage_diameter_mm / 2, g.fuselage_length_mm, axis="x")
    nose = _cone(g.fuselage_diameter_mm / 2, g.fuselage_diameter_mm)
    nose.apply_transform(tf.rotation_matrix(-math.pi / 2, (0, 1, 0)))
    nose.apply_translation((half, 0, 0))

    wing_t = max(6.0, g.wing_chord_mm * 0.1)
    wing_x = half - (g.wing_le_from_nose_mm + g.wing_chord_mm / 2)
    wing = _box(g.wing_chord_mm, g.wingspan_mm, wing_t, translate=(wing_x, 0, 0))

    tail_t = max(4.0, g.tail_chord_mm * 0.1)
    tail_x = half - (g.tail_le_from_nose_mm + g.tail_chord_mm / 2)
    htail = _box(g.tail_chord_mm, g.tail_span_mm, tail_t, translate=(tail_x, 0, 0))
    vtail = _box(
        g.tail_chord_mm,
        tail_t,
        g.tail_span_mm * 0.5,
        translate=(tail_x, 0, g.tail_span_mm * 0.25),
    )
    return trimesh.util.concatenate([fuse, nose, wing, htail, vtail])


# ── Rocket ───────────────────────────────────────────────────────────────────
def _rocket_fin(r: float, cr: float, ct: float, s: float, xr: float, t: float) -> trimesh.Trimesh:
    # Trapezoidal prism, fin pointing +x, axis along z. (x, y, z) mm.
    v = np.array(
        [
            [r, t / 2, 0],
            [r, t / 2, cr],
            [r + s, t / 2, xr + ct],
            [r + s, t / 2, xr],
            [r, -t / 2, 0],
            [r, -t / 2, cr],
            [r + s, -t / 2, xr + ct],
            [r + s, -t / 2, xr],
        ],
        dtype=float,
    )
    f = np.array(
        [
            [0, 1, 2],
            [0, 2, 3],  # front
            [4, 6, 5],
            [4, 7, 6],  # back
            [0, 1, 5],
            [0, 5, 4],  # A-B
            [1, 2, 6],
            [1, 6, 5],  # B-C
            [2, 3, 7],
            [2, 7, 6],  # C-D
            [3, 0, 4],
            [3, 4, 7],  # D-A
        ]
    )
    return trimesh.Trimesh(vertices=v, faces=f, process=False)


def _rocket_mesh(g: RocketGeometry) -> trimesh.Trimesh:
    r = g.body_diameter_mm / 2
    body = _cylinder(r, g.body_length_mm, axis="z", translate=(0, 0, g.body_length_mm / 2))
    nose = _cone(r, g.nose_length_mm, translate=(0, 0, g.body_length_mm))
    parts = [body, nose]
    for i in range(g.num_fins):
        fin = _rocket_fin(r, g.fin_root_mm, g.fin_tip_mm, g.fin_span_mm, g.fin_sweep_mm, 3.0)
        fin.apply_transform(tf.rotation_matrix(2 * math.pi * i / g.num_fins, (0, 0, 1)))
        parts.append(fin)
    return trimesh.util.concatenate(parts)


def build_mesh(geometry: Geometry) -> trimesh.Trimesh:
    if isinstance(geometry, DroneGeometry):
        return _drone_mesh(geometry)
    if isinstance(geometry, PlaneGeometry):
        return _plane_mesh(geometry)
    return _rocket_mesh(geometry)


def solid_volume_cm3(geometry: Geometry) -> float:
    """Analytic solid volume of the primitives (mm^3 -> cm^3)."""
    if isinstance(geometry, DroneGeometry):
        body = geometry.body_length_mm * geometry.body_width_mm * geometry.body_height_mm
        arms = geometry.num_rotors * geometry.arm_length_mm * 10.0 * 6.0
        hubs = geometry.num_rotors * math.pi * 9.0**2 * 12.0
        vol = body + arms + hubs
    elif isinstance(geometry, PlaneGeometry):
        fuse = math.pi * (geometry.fuselage_diameter_mm / 2) ** 2 * geometry.fuselage_length_mm
        wing = (
            geometry.wing_chord_mm * geometry.wingspan_mm * max(6.0, geometry.wing_chord_mm * 0.1)
        )
        tail = (
            geometry.tail_chord_mm * geometry.tail_span_mm * max(4.0, geometry.tail_chord_mm * 0.1)
        )
        vol = fuse + wing + tail
    else:
        r = geometry.body_diameter_mm / 2
        body = math.pi * r**2 * geometry.body_length_mm
        nose = (1 / 3) * math.pi * r**2 * geometry.nose_length_mm
        fin_area = 0.5 * (geometry.fin_root_mm + geometry.fin_tip_mm) * geometry.fin_span_mm
        fins = geometry.num_fins * fin_area * 3.0
        vol = body + nose + fins
    return round(vol / 1000.0, 2)


def mesh_stats(mesh: trimesh.Trimesh) -> dict:
    bb = mesh.bounds
    size = (bb[1] - bb[0]).tolist()
    return {
        "bbox_mm": [round(v, 1) for v in size],
        "surface_area_cm2": round(float(mesh.area) / 100.0, 2),
        "num_faces": int(len(mesh.faces)),
        "watertight": bool(mesh.is_watertight),
    }
