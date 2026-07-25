"""Build-input (specification) schemas.

These drive the recommended base model and, from M2, the aerodynamics analysis.
"""

from __future__ import annotations

from pydantic import BaseModel, ConfigDict, Field

from schemas.common import VehicleType


class MotorSpec(BaseModel):
    kv: float | None = Field(default=None, gt=0)  # rpm/volt (brushless)
    max_thrust_g: float | None = Field(default=None, gt=0)  # optional direct value
    mass_g: float = Field(30, ge=0)
    count: int = Field(1, ge=1)


class BatterySpec(BaseModel):
    mass_g: float = Field(180, ge=0)
    capacity_mah: float = Field(1500, gt=0)
    cells: int = Field(4, ge=1)
    voltage_v: float = Field(14.8, gt=0)


class SpecificationInput(BaseModel):
    motor: MotorSpec = Field(default_factory=MotorSpec)
    battery: BatterySpec = Field(default_factory=BatterySpec)
    payload_g: float = Field(0, ge=0)
    use_case: str = "general"
    # environment
    air_density_kg_m3: float = Field(1.225, gt=0)


class SpecificationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    design_id: int
    data: SpecificationInput


class SpecificationBundle(BaseModel):
    """What the frontend submits: a spec plus the vehicle type it applies to."""

    vehicle_type: VehicleType
    spec: SpecificationInput
