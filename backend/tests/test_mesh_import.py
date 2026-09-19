from __future__ import annotations

import trimesh

from helpers.mesh_import import (
    build_upload_params,
    decimate,
    load_parts,
    mesh_meta,
    part_meta,
    to_glb,
)


def _box_stl(extents=(60, 40, 12), translate=(0, 0, 0)) -> bytes:
    box = trimesh.creation.box(extents=extents)
    box.apply_translation(translate)
    data = box.export(file_type="stl")
    return data if isinstance(data, bytes) else data.encode()


def _with_meta(parts: list[tuple[str, trimesh.Trimesh]]):
    return [
        (mesh, part_meta(mesh, name, f"part_{i}"))
        for i, (name, mesh) in enumerate(parts)
    ]


def test_load_parts_and_glb_roundtrip():
    parts = load_parts([("box.stl", _box_stl())])
    assert len(parts) == 1
    name, mesh = parts[0]
    assert name == "box.stl"
    assert len(mesh.faces) > 0
    # centered at origin
    assert all(abs(c) < 1e-6 for c in mesh.bounds.mean(axis=0).tolist())
    assert decimate(mesh).faces.shape[0] == mesh.faces.shape[0]  # already under target
    assert len(to_glb(mesh)) > 0


def test_load_parts_multi_file_stays_separate():
    # Two boxes, offset from each other in the original files.
    parts = load_parts(
        [
            ("left.stl", _box_stl(translate=(-100, 0, 0))),
            ("right.stl", _box_stl(translate=(100, 0, 0))),
        ]
    )
    assert len(parts) == 2
    names = [name for name, _ in parts]
    assert names == ["left.stl", "right.stl"]
    left_centroid = parts[0][1].bounds.mean(axis=0)
    right_centroid = parts[1][1].bounds.mean(axis=0)
    # Relative offset between the two parts is preserved even though the
    # whole group was recentred at the combined origin.
    assert abs((right_centroid[0] - left_centroid[0]) - 200) < 1e-6


def test_mesh_meta_and_params_for_each_type():
    parts = load_parts([("box.stl", _box_stl())])
    with_meta = _with_meta(parts)
    for vt in ("drone", "plane", "rocket"):
        params = build_upload_params(vt, with_meta, mass_g=500)
        assert params.source == "upload"
        assert params.mesh is not None
        assert len(params.parts) == 1
        assert len(params.components) == 1
        assert params.components[0].mass_g == 500
        assert params.geometry.kind == vt


def test_build_upload_params_multi_part_splits_mass():
    parts = load_parts(
        [
            ("a.stl", _box_stl(extents=(60, 40, 12), translate=(-100, 0, 0))),
            ("b.stl", _box_stl(extents=(60, 40, 12), translate=(100, 0, 0))),
        ]
    )
    with_meta = _with_meta(parts)
    params = build_upload_params("drone", with_meta, mass_g=500)

    assert len(params.parts) == 2
    assert len(params.components) == 2
    ids = {c.id for c in params.components}
    assert ids == {"part_0", "part_1"}
    total_mass = sum(c.mass_g for c in params.components)
    assert abs(total_mass - 500) < 1.0
    # Equal-sized parts split the mass roughly evenly.
    masses = sorted(c.mass_g for c in params.components)
    assert abs(masses[0] - masses[1]) < 1.0

    # Each part still renders as its own mesh: mesh_meta per part matches the
    # decimated part, not the merged pair.
    assert mesh_meta(with_meta[0][0], "a.stl").faces == with_meta[0][1].faces


def test_unsupported_only_raises():
    try:
        load_parts([("model.step", b"not-a-mesh")])
    except ValueError:
        return
    raise AssertionError("expected ValueError for unsupported-only upload")
