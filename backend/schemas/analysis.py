"""Analysis result schemas (weight & balance for M1; aero added in M2)."""

from __future__ import annotations

from pydantic import BaseModel, Field

from schemas.common import Vec3, VehicleType
from schemas.design import DesignParams
from schemas.specification import SpecificationInput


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


# ── M2: aerodynamics + recommendations + cost ────────────────────────────────
class Metric(BaseModel):
    key: str
    label: str
    value: float
    unit: str = ""
    good: bool | None = None  # optional pass/warn indicator
    hint: str = ""


class Aerodynamics(BaseModel):
    vehicle_type: VehicleType
    summary: str
    metrics: list[Metric]
    warnings: list[str] = []


class MaterialOut(BaseModel):
    id: int
    name: str
    density_g_cm3: float
    tensile_mpa: float
    hdt_c: float
    cost_per_kg: float
    printability: str
    notes: str


class MaterialScore(BaseModel):
    name: str
    score: float  # 0..100
    rationale: str


class PrintSettingRec(BaseModel):
    material: str
    part_class: str
    layer_height_mm: float
    infill_pct: int
    walls: int
    orientation_hint: str
    supports: bool
    nozzle_c: int
    bed_c: int
    rationale: str


class CostEstimate(BaseModel):
    material: str
    printed_mass_g: float
    filament_cost: float
    currency: str = "USD"
    print_time_h: float
    note: str


class WindLimit(BaseModel):
    label: str
    value_ms: float  # m/s
    value_kmh: float
    hint: str = ""


class WindCondition(BaseModel):
    situation: str
    verdict: str  # ok | caution | risk


class WindEnvelope(BaseModel):
    vehicle_type: VehicleType
    recommended_max_wind_ms: float
    marginal_max_wind_ms: float
    summary: str
    limits: list[WindLimit] = []
    conditions: list[WindCondition] = []
    notes: list[str] = []


class AnalysisRequest(BaseModel):
    vehicle_type: VehicleType
    params: DesignParams
    spec: SpecificationInput = Field(default_factory=SpecificationInput)
    material_name: str | None = None


class AdviceRequest(BaseModel):
    vehicle_type: VehicleType
    params: DesignParams
    spec: SpecificationInput = Field(default_factory=SpecificationInput)
    provider: str | None = None  # optional per-request LLM override


class AdviceOut(BaseModel):
    provider: str
    feedback: str
    explanation: str


class AnalysisFull(BaseModel):
    weight_balance: WeightBalance
    aerodynamics: Aerodynamics
    wind: WindEnvelope | None = None
    weaknesses: list[str] = []
    materials: list[MaterialScore] = []
    recommended_material: MaterialOut | None = None
    print_settings: PrintSettingRec | None = None
    cost: CostEstimate | None = None
