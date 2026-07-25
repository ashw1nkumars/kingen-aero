from __future__ import annotations

import io
import zipfile

import trimesh

from helpers.export import export_3mf, export_stl
from helpers.geometry import build_mesh, solid_volume_cm3
from schemas.design import DroneGeometry, PlaneGeometry, RocketGeometry

GEOMETRIES = [DroneGeometry(), PlaneGeometry(), RocketGeometry()]


def test_meshes_build_export_and_reload():
    for g in GEOMETRIES:
        mesh = build_mesh(g)
        assert len(mesh.faces) > 0
        assert solid_volume_cm3(g) > 0

        stl = export_stl(mesh)
        reloaded = trimesh.load(io.BytesIO(stl), file_type="stl")
        assert len(reloaded.faces) == len(mesh.faces)


def test_3mf_is_a_valid_package():
    for g in GEOMETRIES:
        data = export_3mf(build_mesh(g))
        buf = io.BytesIO(data)
        assert zipfile.is_zipfile(buf)
        with zipfile.ZipFile(buf) as z:
            names = z.namelist()
            assert "[Content_Types].xml" in names
            assert "3D/3dmodel.model" in names
            assert b"<triangle" in z.read("3D/3dmodel.model")
