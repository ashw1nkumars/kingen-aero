from __future__ import annotations

import trimesh

from helpers.mesh_import import (
    build_upload_params,
    decimate,
    load_and_merge,
    mesh_meta,
    to_glb,
)


def _box_stl() -> bytes:
    data = trimesh.creation.box(extents=(60, 40, 12)).export(file_type="stl")
    return data if isinstance(data, bytes) else data.encode()


def test_load_merge_and_glb_roundtrip():
    mesh = load_and_merge([("box.stl", _box_stl())])
    assert len(mesh.faces) > 0
    # centered at origin
    assert all(abs(c) < 1e-6 for c in mesh.bounds.mean(axis=0).tolist())
    assert decimate(mesh).faces.shape[0] == mesh.faces.shape[0]  # already under target
    assert len(to_glb(mesh)) > 0


def test_mesh_meta_and_params_for_each_type():
    mesh = load_and_merge([("box.stl", _box_stl())])
    meta = mesh_meta(mesh, "box.stl")
    assert meta.faces > 0 and meta.watertight and meta.volume_cm3 is not None
    for vt in ("drone", "plane", "rocket"):
        params = build_upload_params(vt, mesh, meta, mass_g=500)
        assert params.source == "upload"
        assert params.mesh is not None
        assert len(params.components) == 1
        assert params.components[0].mass_g == 500
        assert params.geometry.kind == vt


def test_unsupported_only_raises():
    try:
        load_and_merge([("model.step", b"not-a-mesh")])
    except ValueError:
        return
    raise AssertionError("expected ValueError for unsupported-only upload")
