from __future__ import annotations

from helpers.wind import compute_wind_envelope
from schemas.design import DroneGeometry, PlaneGeometry, RocketGeometry
from schemas.specification import SpecificationInput


def test_plane_envelope_is_ordered():
    env = compute_wind_envelope("plane", PlaneGeometry(), 571, SpecificationInput(), 10.0)
    assert env is not None
    assert env.recommended_max_wind_ms > 0
    assert env.marginal_max_wind_ms > env.recommended_max_wind_ms
    assert env.limits and env.summary


def test_drone_bigger_frame_takes_less_wind():
    spec = SpecificationInput()
    small = compute_wind_envelope("drone", DroneGeometry(arm_length_mm=100), 400, spec, 0.0)
    big = compute_wind_envelope("drone", DroneGeometry(arm_length_mm=250), 400, spec, 0.0)
    assert small is not None and big is not None
    assert big.recommended_max_wind_ms < small.recommended_max_wind_ms


def test_rocket_overstable_takes_less_wind():
    spec = SpecificationInput()
    spec.motor.max_thrust_g = 1500
    stable = compute_wind_envelope("rocket", RocketGeometry(), 158, spec, 1.5)
    over = compute_wind_envelope("rocket", RocketGeometry(), 158, spec, 3.5)
    assert stable is not None and over is not None
    assert over.recommended_max_wind_ms < stable.recommended_max_wind_ms


def test_zero_mass_returns_none():
    assert compute_wind_envelope("plane", PlaneGeometry(), 0, SpecificationInput(), 0) is None
