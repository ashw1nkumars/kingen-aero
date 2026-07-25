from __future__ import annotations

from helpers.weight import compute_weight_balance, plane_neutral_point_mm, rocket_cp_mm
from schemas.design import Component, DroneGeometry, PlaneGeometry, RocketGeometry
from schemas.specification import SpecificationInput
from services.recommendation import build_base_model


def test_cg_is_mass_weighted_mean():
    g = DroneGeometry()
    comps = [
        Component(id="a", label="a", mass_g=100, position_mm=(0, 0, 0)),
        Component(id="b", label="b", mass_g=100, position_mm=(100, 0, 0)),
    ]
    wb = compute_weight_balance("drone", g, comps)
    assert wb.total_mass_g == 200
    assert abs(wb.cg_mm[0] - 50) < 0.01


def test_drone_base_model_is_centered_and_stable():
    params = build_base_model("drone", SpecificationInput())
    wb = compute_weight_balance("drone", params.geometry, params.components)
    assert wb.total_mass_g > 0
    assert abs(wb.cg_mm[0]) < 1 and abs(wb.cg_mm[1]) < 1
    assert wb.stability.metric == "cg_offset_mm"
    assert wb.stability.ok


def test_plane_base_model_lands_in_stable_margin():
    params = build_base_model("plane", SpecificationInput())
    wb = compute_weight_balance("plane", params.geometry, params.components)
    assert wb.stability.metric == "static_margin_pct"
    assert 5 <= wb.stability.value <= 18
    assert wb.stability.ok


def test_rocket_base_model_lands_near_target_caliber():
    params = build_base_model("rocket", SpecificationInput())
    wb = compute_weight_balance("rocket", params.geometry, params.components)
    assert wb.stability.metric == "stability_caliber"
    assert 1.0 <= wb.stability.value <= 2.0


def test_geometry_reference_points_are_downstream_of_nose():
    assert plane_neutral_point_mm(PlaneGeometry())[0] > 0
    assert rocket_cp_mm(RocketGeometry()) > 0


def test_upload_stability_balance():
    from helpers.weight import upload_stability

    balanced = upload_stability((1.0, 1.0, 1.0), [200, 100, 50])
    assert balanced.metric == "cg_offset_pct" and balanced.ok
    off = upload_stability((60.0, 0.0, 0.0), [100, 80, 40])
    assert not off.ok and off.label in ("slightly off", "unbalanced")


def test_empty_design_is_handled():
    wb = compute_weight_balance("drone", DroneGeometry(), [])
    assert wb.total_mass_g == 0
    assert wb.stability.label == "unknown"
