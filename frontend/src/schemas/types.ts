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

export interface DesignParams {
  geometry: Geometry;
  components: Component[];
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
