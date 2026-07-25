"""Import an uploaded 3D model, reduce it, and derive analysis inputs.

Accepts one or more STL / OBJ / PLY / 3MF files (or a zip of them), merges the
parts, decimates for fast in-browser rendering, and maps the mesh's real
bounding box + mass properties onto the parametric analysis pipeline so an
uploaded model runs through the same weight/balance, aero, wind and advisor
paths. The parametric mapping is an approximation (labelled as such in the UI);
the rendered geometry, mass properties and center of gravity are real.
"""

from __future__ import annotations

import io
import zipfile

import fast_simplification
import numpy as np
import trimesh

from schemas.common import VehicleType
from schemas.design import (
    Component,
    DesignParams,
    DroneGeometry,
    MeshMeta,
    PlaneGeometry,
    RocketGeometry,
)

_MESH_EXTS = {"stl", "obj", "ply", "3mf", "glb", "off"}
_TARGET_FACES = 45000


def _flatten(loaded) -> list[trimesh.Trimesh]:
    if isinstance(loaded, trimesh.Trimesh):
        return [loaded] if len(loaded.faces) > 0 else []
    if isinstance(loaded, trimesh.Scene):
        out = []
        for g in loaded.geometry.values():
            if isinstance(g, trimesh.Trimesh) and len(g.faces) > 0:
                out.append(g)
        return out
    return []


def _load_one(name: str, data: bytes) -> list[trimesh.Trimesh]:
    ext = name.lower().rsplit(".", 1)[-1] if "." in name else ""
    if ext == "zip":
        meshes: list[trimesh.Trimesh] = []
        with zipfile.ZipFile(io.BytesIO(data)) as z:
            for inner in z.namelist():
                iext = inner.lower().rsplit(".", 1)[-1] if "." in inner else ""
                if iext in _MESH_EXTS and not inner.startswith("__MACOSX"):
                    try:
                        meshes += _flatten(
                            trimesh.load(io.BytesIO(z.read(inner)), file_type=iext, force="mesh")
                        )
                    except Exception:
                        continue
        return meshes
    if ext in _MESH_EXTS:
        try:
            return _flatten(trimesh.load(io.BytesIO(data), file_type=ext, force="mesh"))
        except Exception:
            return []
    return []  # unsupported (e.g. STEP, SKP) -> skipped


def load_and_merge(files: list[tuple[str, bytes]]) -> trimesh.Trimesh:
    meshes: list[trimesh.Trimesh] = []
    for name, data in files:
        meshes += _load_one(name, data)
    if not meshes:
        raise ValueError("No usable mesh found. Supported: STL, OBJ, PLY, 3MF (or a zip of them).")
    merged = trimesh.util.concatenate(meshes) if len(meshes) > 1 else meshes[0]
    merged.apply_translation(-merged.bounds.mean(axis=0))  # center at origin
    return merged


def decimate(mesh: trimesh.Trimesh, target_faces: int = _TARGET_FACES) -> trimesh.Trimesh:
    if len(mesh.faces) <= target_faces:
        return mesh
    reduction = 1.0 - (target_faces / len(mesh.faces))
    reduction = float(min(0.98, max(0.05, reduction)))
    v, f = fast_simplification.simplify(
        np.asarray(mesh.vertices, dtype=np.float32),
        np.asarray(mesh.faces, dtype=np.int32),
        target_reduction=reduction,
    )
    # process=True cleans the simplified output and computes normals, so the
    # exported GLB is lit correctly in the viewer (decimation drops normals).
    return trimesh.Trimesh(vertices=v, faces=f, process=True)


def to_glb(mesh: trimesh.Trimesh) -> bytes:
    data = mesh.export(file_type="glb")
    return data if isinstance(data, bytes) else bytes(data)


def mesh_meta(mesh: trimesh.Trimesh, filename: str) -> MeshMeta:
    size = (mesh.bounds[1] - mesh.bounds[0]).tolist()
    watertight = bool(mesh.is_watertight)
    return MeshMeta(
        filename=filename,
        faces=int(len(mesh.faces)),
        bbox_mm=[round(float(v), 1) for v in size],
        surface_area_cm2=round(float(mesh.area) / 100.0, 1),
        volume_cm3=round(float(mesh.volume) / 1000.0, 1) if watertight else None,
        watertight=watertight,
    )


def _sorted_dims(mesh: trimesh.Trimesh) -> tuple[float, float, float]:
    dims = sorted((mesh.bounds[1] - mesh.bounds[0]).tolist(), reverse=True)
    return max(dims[0], 1.0), max(dims[1], 1.0), max(dims[2], 1.0)


def derive_geometry(
    vehicle_type: VehicleType, mesh: trimesh.Trimesh
) -> DroneGeometry | PlaneGeometry | RocketGeometry:
    """Map the mesh bounding box (L >= M >= S) onto parametric geometry."""
    length, mid, small = _sorted_dims(mesh)
    if vehicle_type == "plane":
        return PlaneGeometry(
            wingspan_mm=mid,
            wing_chord_mm=max(30.0, length * 0.22),
            wing_le_from_nose_mm=length * 0.30,
            fuselage_length_mm=length,
            fuselage_diameter_mm=max(10.0, small),
            tail_span_mm=max(40.0, mid * 0.32),
            tail_chord_mm=max(20.0, length * 0.12),
            tail_le_from_nose_mm=length * 0.72,
        )
    if vehicle_type == "rocket":
        return RocketGeometry(
            body_diameter_mm=max(10.0, small),
            body_length_mm=max(20.0, length * 0.8),
            nose_length_mm=max(10.0, length * 0.2),
            num_fins=4,
            fin_root_mm=max(15.0, length * 0.15),
            fin_tip_mm=max(8.0, length * 0.07),
            fin_span_mm=max(15.0, mid * 0.4),
            fin_sweep_mm=max(5.0, length * 0.08),
        )
    span = max(length, mid)
    return DroneGeometry(
        arm_length_mm=max(40.0, span * 0.38),
        num_rotors=4,
        body_width_mm=max(20.0, span * 0.22),
        body_length_mm=max(20.0, span * 0.22),
        body_height_mm=max(10.0, small * 0.6),
        prop_diameter_in=max(2.0, (span * 0.35) / 25.4),
    )


def estimate_mass_g(mesh: trimesh.Trimesh) -> float:
    """Rough starting mass: printed shell of the bounding surface in PLA."""
    # Treat the model as a ~1.2 mm PLA shell over its surface area.
    shell_cm3 = (float(mesh.area) / 100.0) * 0.12
    return round(max(20.0, shell_cm3 * 1.24), 0)


def build_upload_params(
    vehicle_type: VehicleType,
    mesh: trimesh.Trimesh,
    meta: MeshMeta,
    mass_g: float | None,
) -> DesignParams:
    geometry = derive_geometry(vehicle_type, mesh)
    mass = mass_g if (mass_g and mass_g > 0) else estimate_mass_g(mesh)
    # Single airframe mass at the model's center of volume (mesh is centered at
    # origin, so the centroid offset is the CG marker position).
    centroid = mesh.centroid.tolist()
    component = Component(
        id="airframe",
        label="Uploaded model",
        mass_g=round(mass, 1),
        position_mm=(round(centroid[0], 1), round(centroid[1], 1), round(centroid[2], 1)),
    )
    return DesignParams(
        geometry=geometry, components=[component], source="upload", mesh=meta
    )
