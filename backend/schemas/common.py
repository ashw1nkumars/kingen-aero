"""Shared schema primitives."""

from __future__ import annotations

from typing import Literal

VehicleType = Literal["drone", "rocket", "plane"]

# A 3D vector in millimetres. Coordinate frames (see schemas/design.py):
#   plane / rocket : x = station from nose (0 at tip, increasing aft),
#                    y = right, z = up.
#   drone          : origin at geometric center; x = forward, y = right, z = up.
Vec3 = tuple[float, float, float]
