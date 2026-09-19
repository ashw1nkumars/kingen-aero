"""Design + parametric-geometry schemas (the shared contract).

`Design.params` holds the *geometry* (dims that define the parametric shape and
that the 3D viewer + STL export both build from) plus the *component layout*
(point masses with positions used for weight & balance).
"""

from __future__ import annotations

from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field

from schemas.common import Vec3, VehicleType


class Component(BaseModel):
    """A point mass placed in the design's coordinate frame (mm)."""

    id: str
    label: str
    mass_g: float = Field(ge=0)
    position_mm: Vec3 = (0.0, 0.0, 0.0)


class DroneGeometry(BaseModel):
    kind: Literal["drone"] = "drone"
    arm_length_mm: float = Field(125, gt=0)  # rotor hub to center
    num_rotors: int = Field(4, ge=3, le=8)
    body_width_mm: float = Field(90, gt=0)
    body_length_mm: float = Field(90, gt=0)
    body_height_mm: float = Field(30, gt=0)
    prop_diameter_in: float = Field(5.0, gt=0)


class PlaneGeometry(BaseModel):
    kind: Literal["plane"] = "plane"
    wingspan_mm: float = Field(1200, gt=0)
    wing_chord_mm: float = Field(200, gt=0)
    wing_le_from_nose_mm: float = Field(300, ge=0)  # wing leading edge station
    fuselage_length_mm: float = Field(950, gt=0)
    fuselage_diameter_mm: float = Field(70, gt=0)
    tail_span_mm: float = Field(360, gt=0)
    tail_chord_mm: float = Field(120, gt=0)
    tail_le_from_nose_mm: float = Field(780, ge=0)  # horizontal-tail LE station


class RocketGeometry(BaseModel):
    kind: Literal["rocket"] = "rocket"
    body_diameter_mm: float = Field(66, gt=0)
    body_length_mm: float = Field(600, gt=0)
    nose_length_mm: float = Field(130, gt=0)
    num_fins: int = Field(4, ge=3, le=6)
    fin_root_mm: float = Field(120, gt=0)
    fin_tip_mm: float = Field(60, ge=0)
    fin_span_mm: float = Field(70, gt=0)
    fin_sweep_mm: float = Field(60, ge=0)  # leading-edge sweep, root LE to tip LE


Geometry = Annotated[
    DroneGeometry | PlaneGeometry | RocketGeometry,
    Field(discriminator="kind"),
]


class MeshMeta(BaseModel):
    """Properties of an uploaded mesh (rendered directly in the viewer)."""

    filename: str
    faces: int
    bbox_mm: list[float]
    surface_area_cm2: float
    volume_cm3: float | None = None
    watertight: bool = False


class PartMeta(MeshMeta):
    """MeshMeta for one part of a multi-file upload, kept separate from its
    siblings instead of being merged into one shape."""

    id: str


class DesignParams(BaseModel):
    geometry: Geometry
    components: list[Component] = Field(default_factory=list)
    # "parametric" designs are built from sliders; "upload" designs render an
    # imported mesh and map its bounding box onto the analysis (approximate).
    source: Literal["parametric", "upload"] = "parametric"
    # Aggregate stats across every uploaded part (whole-model bounding box,
    # combined surface area, etc.) - what the summary card and 3D-viewer fit
    # use. `parts` is the per-part breakdown; each part also renders and gets
    # weighed (see `components`) independently.
    mesh: MeshMeta | None = None
    parts: list[PartMeta] = Field(default_factory=list)


class DesignCreate(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    vehicle_type: VehicleType
    # If omitted, the API seeds a recommended base model for the vehicle type.
    params: DesignParams | None = None
    notes: str = ""


class DesignUpdate(BaseModel):
    name: str | None = Field(default=None, max_length=200)
    params: DesignParams | None = None
    notes: str | None = None


class DesignOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    vehicle_type: VehicleType
    params: DesignParams
    notes: str
    created_at: datetime
    updated_at: datetime


class DesignSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    vehicle_type: VehicleType
    updated_at: datetime
