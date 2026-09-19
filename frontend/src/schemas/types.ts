// Shared API types. These mirror the FROZEN backend contract exactly; do not
// change field names or shapes without a matching backend change.

export type VehicleType = "drone" | "rocket" | "plane";

export interface Component {
  id: string;
  label: string;
  mass_g: number;
  position_mm: [number, number, number];
}

export interface DroneGeometry {
  kind: "drone";
  arm_length_mm: number;
  num_rotors: number;
  body_width_mm: number;
  body_length_mm: number;
  body_height_mm: number;
  prop_diameter_in: number;
}

export interface PlaneGeometry {
  kind: "plane";
  wingspan_mm: number;
  wing_chord_mm: number;
  wing_le_from_nose_mm: number;
  fuselage_length_mm: number;
  fuselage_diameter_mm: number;
  tail_span_mm: number;
  tail_chord_mm: number;
  tail_le_from_nose_mm: number;
}

export interface RocketGeometry {
  kind: "rocket";
  body_diameter_mm: number;
  body_length_mm: number;
  nose_length_mm: number;
  num_fins: number;
  fin_root_mm: number;
  fin_tip_mm: number;
  fin_span_mm: number;
  fin_sweep_mm: number;
}

export type Geometry = DroneGeometry | PlaneGeometry | RocketGeometry;

// Facts about an uploaded mesh, returned by POST /designs/upload on the design
// whose params.source === "upload". `bbox_mm` is the axis-aligned bounding box
// in millimetres; the mesh is centred at the origin in the same frame.
export interface MeshMeta {
  filename: string;
  faces: number;
  bbox_mm: number[];
  surface_area_cm2: number;
  volume_cm3: number | null;
  watertight: boolean;
}

// One part of a (possibly multi-file) upload. Each part is rendered and
// weighed independently (see the matching Component with the same id) rather
// than being merged into a single shape.
export interface PartMeta extends MeshMeta {
  id: string;
}

export interface DesignParams {
  geometry: Geometry;
  components: Component[];
  // "parametric" for slider-built designs (mesh null); "upload" for imported
  // meshes (mesh set). Existing designs are "parametric" with mesh null.
  source: "parametric" | "upload";
  // Aggregate stats across every uploaded part; drives the summary card and
  // the viewer's fit-to-model.
  mesh: MeshMeta | null;
  // Per-part breakdown; empty for parametric designs.
  parts: PartMeta[];
}

export interface DesignSummary {
  id: number;
  name: string;
  vehicle_type: VehicleType;
  updated_at: string;
}

export interface Design {
  id: number;
  name: string;
  vehicle_type: VehicleType;
  params: DesignParams;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface ComponentMass {
  id: string;
  label: string;
  mass_g: number;
  fraction: number;
}

export interface Stability {
  metric: string;
  value: number;
  label: string;
  ok: boolean;
  target: string;
  reference_mm: number | null;
  notes: string[];
}

export interface WeightBalance {
  total_mass_g: number;
  cg_mm: [number, number, number];
  components: ComponentMass[];
  stability: Stability;
}

// ── M2: aerodynamics + material / print recommendations + cost ───────────────
export interface Metric {
  key: string;
  label: string;
  value: number;
  unit: string;
  good: boolean | null;
  hint: string;
}

export interface Aerodynamics {
  vehicle_type: VehicleType;
  summary: string;
  metrics: Metric[];
  warnings: string[];
}

export interface MaterialOut {
  id: number;
  name: string;
  density_g_cm3: number;
  tensile_mpa: number;
  hdt_c: number;
  cost_per_kg: number;
  printability: string;
  notes: string;
}

export interface MaterialScore {
  name: string;
  score: number;
  rationale: string;
}

export interface PrintSettingRec {
  material: string;
  part_class: string;
  layer_height_mm: number;
  infill_pct: number;
  walls: number;
  orientation_hint: string;
  supports: boolean;
  nozzle_c: number;
  bed_c: number;
  rationale: string;
}

export interface CostEstimate {
  material: string;
  printed_mass_g: number;
  filament_cost: number;
  currency: string;
  print_time_h: number;
  note: string;
}

// ── M3: wind operating envelope (numeric limits + qualitative conditions) ────
export interface WindLimit {
  label: string;
  value_ms: number;
  value_kmh: number;
  hint: string;
}

// verdict is one of "ok" | "caution" | "risk".
export interface WindCondition {
  situation: string;
  verdict: string;
}

export interface WindEnvelope {
  vehicle_type: VehicleType;
  recommended_max_wind_ms: number;
  marginal_max_wind_ms: number;
  summary: string;
  limits: WindLimit[];
  conditions: WindCondition[];
  notes: string[];
}

export interface AnalysisFull {
  weight_balance: WeightBalance;
  aerodynamics: Aerodynamics;
  wind: WindEnvelope | null;
  weaknesses: string[];
  materials: MaterialScore[];
  recommended_material: MaterialOut | null;
  print_settings: PrintSettingRec | null;
  cost: CostEstimate | null;
}

// ── M2: build inputs (specification) ─────────────────────────────────────────
export interface MotorSpec {
  kv: number | null;
  max_thrust_g: number | null;
  mass_g: number;
  count: number;
}

export interface BatterySpec {
  mass_g: number;
  capacity_mah: number;
  cells: number;
  voltage_v: number;
}

export interface SpecInput {
  motor: MotorSpec;
  battery: BatterySpec;
  payload_g: number;
  use_case: string;
  air_density_kg_m3: number;
}

// Response shape for GET/PUT /designs/{id}/specification.
export interface SpecificationOut {
  id: number;
  design_id: number;
  data: SpecInput;
}

// ── M4: LLM design advisor + provider info ───────────────────────────────────
// GET /providers reports which LLM backend is configured. It never contains
// keys; `available` maps provider name -> whether it is usable in this build.
export interface ProvidersInfo {
  active: string;
  resolved: string;
  available: Record<string, boolean>;
  models?: Record<string, string>;
}

// POST /analysis/advice returns qualitative feedback on the current design.
// `feedback` / `explanation` are plain text (render as text, not HTML).
export interface Advice {
  provider: string;
  feedback: string;
  explanation: string;
}
