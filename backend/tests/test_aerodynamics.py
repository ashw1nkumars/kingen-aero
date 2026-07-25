from __future__ import annotations

from helpers.aerodynamics import compute_aerodynamics
from schemas.analysis import Aerodynamics
from schemas.design import DroneGeometry, PlaneGeometry, RocketGeometry
from schemas.specification import SpecificationInput


def _metric(aero: Aerodynamics, key: str) -> float:
    return next(m.value for m in aero.metrics if m.key == key)


def test_plane_aero_is_reasonable():
    aero = compute_aerodynamics("plane", PlaneGeometry(), 571, SpecificationInput())
    assert abs(_metric(aero, "aspect_ratio") - 6.0) < 0.01  # 1200/200
    assert 10 < _metric(aero, "stall_speed") < 90  # km/h
    assert _metric(aero, "ld_max") > 3
    assert _metric(aero, "thrust_required") > 0


def test_drone_twr_and_endurance():
    spec = SpecificationInput()
    spec.motor.max_thrust_g = 600
    aero = compute_aerodynamics("drone", DroneGeometry(), 452, spec)
    assert abs(_metric(aero, "twr") - (600 * 4 / 452)) < 0.05
    assert _metric(aero, "endurance") > 0
    assert 0 < _metric(aero, "hover_throttle") <= 100


def test_rocket_twr_and_apogee():
    spec = SpecificationInput()
    spec.motor.max_thrust_g = 2000
    aero = compute_aerodynamics("rocket", RocketGeometry(), 158, spec)
    assert _metric(aero, "twr") > 5
    assert _metric(aero, "apogee") > 0


def test_zero_mass_is_handled():
    aero = compute_aerodynamics("plane", PlaneGeometry(), 0, SpecificationInput())
    assert aero.metrics == []
    assert aero.warnings
