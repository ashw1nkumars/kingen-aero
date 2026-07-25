"""Analysis result schemas (weight & balance for M1; aero added in M2)."""

from __future__ import annotations

from pydantic import BaseModel

from schemas.common import Vec3, VehicleType
from schemas.design import DesignParams


class ComponentMass(BaseModel):
    id: str
    label: str
    mass_g: float
    fraction: float  # share of total mass, 0..1


class Stability(BaseModel):
    # Which metric applies depends on vehicle type:
    #   plane  -> static_margin_pct (target ~5..15)
    #   rocket -> stability_caliber (target ~1..2)
    #   drone  -> cg_offset_mm (target near 0)
    metric: str
    value: float
    label: str  # stable | marginal | unstable
    ok: bool
    target: str  # human-readable target range
    # reference point used (neutral point / CP station, or rotor centroid)
    reference_mm: float | None = None
    notes: list[str] = []


class WeightBalance(BaseModel):
    total_mass_g: float
    cg_mm: Vec3
    components: list[ComponentMass]
    stability: Stability


class WeightBalanceRequest(BaseModel):
    """Stateless weight & balance (used for live preview while editing)."""

    vehicle_type: VehicleType
    params: DesignParams
