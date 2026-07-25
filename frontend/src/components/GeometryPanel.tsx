// Geometry editor: a labelled slider + number input per field of the current
// geometry. Field sets switch on the geometry kind. Every edit routes through
// setGeometryField, which drives the debounced analysis + autosave.

import type { VehicleType } from "../schemas/types";
import { useDesignStore } from "../store/design";
import { Module } from "./Module";

interface FieldSpec {
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
  unit: string;
}

const FIELD_SPECS: Record<VehicleType, FieldSpec[]> = {
  drone: [
    { key: "arm_length_mm", label: "Arm length", min: 60, max: 400, step: 5, unit: "mm" },
    { key: "num_rotors", label: "Rotors", min: 3, max: 8, step: 1, unit: "" },
    { key: "body_width_mm", label: "Body width", min: 30, max: 300, step: 5, unit: "mm" },
    { key: "body_length_mm", label: "Body length", min: 30, max: 300, step: 5, unit: "mm" },
    { key: "body_height_mm", label: "Body height", min: 10, max: 120, step: 2, unit: "mm" },
    { key: "prop_diameter_in", label: "Prop diameter", min: 3, max: 20, step: 0.5, unit: "in" },
  ],
  plane: [
    { key: "wingspan_mm", label: "Wingspan", min: 400, max: 3000, step: 10, unit: "mm" },
    { key: "wing_chord_mm", label: "Wing chord", min: 80, max: 500, step: 5, unit: "mm" },
    { key: "wing_le_from_nose_mm", label: "Wing LE from nose", min: 50, max: 1200, step: 5, unit: "mm" },
    { key: "fuselage_length_mm", label: "Fuselage length", min: 300, max: 2500, step: 10, unit: "mm" },
    { key: "fuselage_diameter_mm", label: "Fuselage diameter", min: 20, max: 200, step: 2, unit: "mm" },
    { key: "tail_span_mm", label: "Tail span", min: 100, max: 1000, step: 5, unit: "mm" },
    { key: "tail_chord_mm", label: "Tail chord", min: 40, max: 300, step: 5, unit: "mm" },
    { key: "tail_le_from_nose_mm", label: "Tail LE from nose", min: 200, max: 2400, step: 10, unit: "mm" },
  ],
  rocket: [
    { key: "body_diameter_mm", label: "Body diameter", min: 20, max: 200, step: 2, unit: "mm" },
    { key: "body_length_mm", label: "Body length", min: 100, max: 2000, step: 10, unit: "mm" },
    { key: "nose_length_mm", label: "Nose length", min: 30, max: 600, step: 5, unit: "mm" },
    { key: "num_fins", label: "Fins", min: 3, max: 6, step: 1, unit: "" },
    { key: "fin_root_mm", label: "Fin root chord", min: 30, max: 300, step: 5, unit: "mm" },
    { key: "fin_tip_mm", label: "Fin tip chord", min: 0, max: 250, step: 5, unit: "mm" },
    { key: "fin_span_mm", label: "Fin span", min: 20, max: 250, step: 5, unit: "mm" },
    { key: "fin_sweep_mm", label: "Fin sweep", min: 0, max: 300, step: 5, unit: "mm" },
  ],
};

function SliderField({
  spec,
  value,
  onChange,
}: {
  spec: FieldSpec;
  value: number;
  onChange: (value: number) => void;
}) {
  const handle = (raw: string) => {
    const n = Number(raw);
    if (Number.isFinite(n)) onChange(n);
  };
  return (
    <label className="field">
      <span className="field-label">
        {spec.label}
        {spec.unit && <span className="field-unit">{spec.unit}</span>}
      </span>
      <div className="field-row">
        <input
          type="range"
          min={spec.min}
          max={spec.max}
          step={spec.step}
          value={value}
          onChange={(e) => handle(e.target.value)}
        />
        <input
          type="number"
          className="num"
          step={spec.step}
          value={value}
          onChange={(e) => handle(e.target.value)}
        />
      </div>
    </label>
  );
}

export function GeometryPanel() {
  const geometry = useDesignStore((s) => s.params?.geometry ?? null);
  const setGeometryField = useDesignStore((s) => s.setGeometryField);

  if (!geometry) return null;

  const specs = FIELD_SPECS[geometry.kind];
  const values = geometry as unknown as Record<string, number>;

  return (
    <Module
      id="geometry"
      title="Geometry"
      group="left"
      defaultOpen
      summary={<span className="panel-tag">{geometry.kind}</span>}
    >
      <div className="fields">
        {specs.map((spec) => (
          <SliderField
            key={spec.key}
            spec={spec}
            value={values[spec.key]}
            onChange={(v) => setGeometryField(spec.key, v)}
          />
        ))}
      </div>
    </Module>
  );
}
